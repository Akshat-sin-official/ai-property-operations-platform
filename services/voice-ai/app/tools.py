"""Schema-validated tool contracts proposed by the LLM and enforced by the Policy Layer."""

from typing import Literal, Optional
from pydantic import BaseModel, Field


class CreateRequestInput(BaseModel):
    category: Literal[
        "housekeeping",
        "room_service",
        "maintenance",
        "security",
        "assistance",
        "reservations",
        "billing",
        "lost_and_found",
        "complaints",
        "medical_emergency",
        "other",
    ]
    description: str = Field(..., min_length=3, max_length=500)
    location_text: str = Field(..., min_length=1, max_length=100)
    urgency_hint: Literal["P0", "P1", "P2", "P3"] = "P2"


class GetRequestStatusInput(BaseModel):
    request_id: Optional[str] = None
    room_number: Optional[str] = None


class LookupPropertyFactInput(BaseModel):
    query: str = Field(..., min_length=2, max_length=200)


class TriggerEmergencyInput(BaseModel):
    emergency_type: Literal["fire", "medical", "security", "water_electrical"]
    location_text: str = Field(default="unknown", max_length=100)


class HandoffToHumanInput(BaseModel):
    reason: str = Field(..., min_length=3, max_length=200)
    summary: str = Field(..., min_length=5, max_length=500)
