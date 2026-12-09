"""FastAPI Voice AI Orchestrator: parallel Emergency Detector + CascadedRuntime + Policy Layer."""

import os
from typing import Any
import httpx
from fastapi import FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.emergency_detector import detect_emergency
from app.runtime import CascadedRuntime
from app.sarvam import SarvamVoiceAdapter

CORE_URL = os.getenv("CORE_URL", "http://localhost:4000")
runtime = CascadedRuntime()
sarvam = SarvamVoiceAdapter()

app = FastAPI(title="AI Property Ops - Voice AI Orchestrator", version="0.2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class TurnRequest(BaseModel):
    property_id: str
    session_id: str
    utterance: str = Field(..., min_length=1)
    location_hint: str | None = None


class TurnResponse(BaseModel):
    emergency_detected: bool
    emergency_type: str
    reply_text: str
    tool_result: dict[str, Any] | None = None


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "voice-ai"}


async def _execute_core_tool(
    property_id: str, session_id: str, actor: str, tool: str, args: dict[str, Any]
) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=5.0) as client:
        resp = await client.post(
            f"{CORE_URL}/v1/tools/execute",
            json={
                "propertyId": property_id,
                "sessionId": session_id,
                "actor": actor,
                "tool": tool,
                "args": args,
            },
        )
        return resp.json() if resp.status_code in (200, 403) else {"error": resp.text}


@app.post("/v1/turn", response_model=TurnResponse)
async def handle_turn(req: TurnRequest) -> TurnResponse:
    # 1. Parallel Emergency Detector runs on every utterance
    em = detect_emergency(req.utterance)
    if em.detected:
        tool_data = await _execute_core_tool(
            req.property_id,
            req.session_id,
            "ai_agent_emergency",
            "create_request",
            {
                "category": "medical_emergency" if em.emergency_type == "medical" else "security",
                "description": req.utterance,
                "location_text": req.location_hint or "unknown",
                "urgency_hint": "P0",
            },
        )
        return TurnResponse(
            emergency_detected=True,
            emergency_type=em.emergency_type,
            reply_text="I have alerted the duty team immediately and I am staying on the line with you. Please tell me your exact room or floor.",
            tool_result=tool_data,
        )

    # 2. CascadedRuntime intent/slot extraction
    intent = await runtime.extract_intent(req.utterance, req.location_hint)
    action = intent.get("action")

    if action == "refuse":
        return TurnResponse(
            emergency_detected=False,
            emergency_type="none",
            reply_text="I'm sorry, I'm not able to process that request directly. Let me connect you with the front desk.",
            tool_result={"allowed": False, "reason": "Blocked by AI policy"},
        )

    if action == "clarify":
        return TurnResponse(
            emergency_detected=False,
            emergency_type="none",
            reply_text=intent.get("clarify_question", "Could you please confirm your room number?"),
            tool_result=None,
        )

    # 3. Execute create_request through deterministic Policy Layer
    tool_data = await _execute_core_tool(
        req.property_id,
        req.session_id,
        "ai_agent",
        "create_request",
        {
            "category": intent.get("category", "other"),
            "description": intent.get("description", req.utterance),
            "location_text": intent.get("location_text", req.location_hint or "unknown"),
            "urgency_hint": intent.get("urgency_hint", "P2"),
        },
    )

    if tool_data.get("allowed"):
        req_id = tool_data.get("result", {}).get("requestId", "")[:8]
        reply = f"Done, I have raised your {intent.get('category', 'service')} request for room {intent.get('location_text')} (Ref: {req_id})."
    else:
        reply = "I'm sorry, I couldn't log that request right now. Let me transfer you to the front desk."

    return TurnResponse(
        emergency_detected=False,
        emergency_type="none",
        reply_text=reply,
        tool_result=tool_data,
    )


@app.post("/v1/voice/turn")
async def handle_voice_turn(
    property_id: str = Form(...),
    session_id: str = Form(...),
    location_hint: str = Form(default="unknown"),
    audio: UploadFile = File(...),
) -> dict[str, Any]:
    audio_bytes = await audio.read()
    transcript = await sarvam.transcribe(audio_bytes, audio.filename or "audio.webm")
    turn_res = await handle_turn(
        TurnRequest(
            property_id=property_id,
            session_id=session_id,
            utterance=transcript or "hello",
            location_hint=location_hint,
        )
    )
    audio_b64 = await sarvam.synthesize(turn_res.reply_text)
    return {
        "transcript": transcript,
        "audio_base64": audio_b64,
        **turn_res.model_dump(),
    }
