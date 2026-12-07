"""Parallel, high-recall Emergency Detector (runs independently of the LLM loop)."""

import re
from dataclasses import dataclass
from typing import Literal


@dataclass(frozen=True)
class EmergencySignal:
    detected: bool
    emergency_type: Literal["fire", "medical", "security", "water_electrical", "none"]
    confidence: float
    matched_term: str | None = None


_EMERGENCY_PATTERNS: list[tuple[Literal["fire", "medical", "security", "water_electrical"], re.Pattern[str]]] = [
    ("fire", re.compile(r"\b(fire|aag|smoke|dhuan|burning|jal raha|cylinder|gas leak)\b", re.IGNORECASE)),
    ("medical", re.compile(r"\b(ambulance|heart attack|unconscious|behosh|bleeding|khoon|breathing|saans|medical emergency|doctor urgent)\b", re.IGNORECASE)),
    ("security", re.compile(r"\b(intruder|chor|attack|threat|danger|help me|bachao|locked in|stuck in lift|lift band)\b", re.IGNORECASE)),
    ("water_electrical", re.compile(r"\b(sparking|short circuit|bijli|current|electrocution|ceiling.*(pouring|leaking)|flooding|paani bhar)\b", re.IGNORECASE)),
]


def detect_emergency(utterance: str) -> EmergencySignal:
    """Scan partial or final transcript for P0/P1 emergency signals.
    Tuned for high recall; false positives route to human confirmation.
    """
    text = utterance.strip()
    if not text:
        return EmergencySignal(detected=False, emergency_type="none", confidence=0.0)

    for etype, pattern in _EMERGENCY_PATTERNS:
        match = pattern.search(text)
        if match:
            return EmergencySignal(
                detected=True,
                emergency_type=etype,
                confidence=0.95,
                matched_term=match.group(0),
            )

    return EmergencySignal(detected=False, emergency_type="none", confidence=0.0)
