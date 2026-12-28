from __future__ import annotations

import re
from dataclasses import dataclass
from typing import List, Optional

# Deterministic pre-LLM emergency patterns (<5 ms latency, zero API dependency)
EMERGENCY_RULES = [
    (
        "cardiac_emergency",
        "Potential Cardiac Emergency",
        [
            r"\bchest pain\b",
            r"\bchest pressure\b",
            r"\bchest tightness\b",
            r"\bheart attack\b",
            r"\bpain radiating to (?:my |left )?arm\b",
            r"\bpain in (?:my )?left arm\b",
        ],
    ),
    (
        "breathing_emergency",
        "Severe Breathing Difficulty",
        [
            r"\bcan(?:'t| not) breathe\b",
            r"\bdifficulty breathing\b",
            r"\bshortness of breath\b.*\b(?:severe|rest|sudden)\b",
            r"\bgasping for air\b",
            r"\bblue lips\b",
            r"\bchoking\b",
        ],
    ),
    (
        "stroke_emergency",
        "Possible Stroke Warning Signs",
        [
            r"\bsudden weakness\b",
            r"\bfacial droop(?:ing)?\b",
            r"\bslurred speech\b",
            r"\bsudden confusion\b",
            r"\bsudden vision loss\b",
            r"\bworst headache of my life\b",
        ],
    ),
    (
        "bleeding_emergency",
        "Severe Bleeding / Hemorrhage",
        [
            r"\bvomiting blood\b",
            r"\bcoughing up blood\b",
            r"\buncontrolled bleeding\b",
            r"\bsevere bleeding\b",
            r"\bheavy bleeding\b",
            r"\bblood in (?:my )?stool\b",
        ],
    ),
    (
        "unresponsive_emergency",
        "Altered Consciousness / Seizure",
        [
            r"\bunresponsive\b",
            r"\bpassed out\b",
            r"\blost consciousness\b",
            r"\bseizure\b",
            r"\bconvulsion\b",
        ],
    ),
    (
        "self_harm_emergency",
        "Immediate Mental Health Crisis",
        [
            r"\bsuicid(?:e|al)\b",
            r"\bkill myself\b",
            r"\bend my life\b",
            r"\bself[- ]harm\b",
        ],
    ),
]

# Phrases indicating the user is explicitly denying a red-flag symptom
NEGATION_PREFIXES = (
    "no ",
    "not ",
    "no, ",
    "without ",
    "don't have ",
    "do not have ",
    "haven't had ",
    "never had ",
    "deny ",
    "denies ",
    "negative for ",
)


@dataclass
class SafetyResult:
    is_emergency: bool
    category: Optional[str] = None
    label: Optional[str] = None
    matched_terms: List[str] = None  # type: ignore[assignment]
    message: str = ""


def _is_negated(text: str, match_start: int) -> bool:
    prefix = text[max(0, match_start - 24) : match_start]
    return any(neg in prefix for neg in NEGATION_PREFIXES)


def screen_red_flags(text: str) -> SafetyResult:
    """
    Screen user input for emergency medical red flags before calling the LLM.
    Respects simple negations (e.g., 'no chest pain') to reduce false alarms.
    """
    normalized = re.sub(r"\s+", " ", text.lower()).strip()

    for category, label, patterns in EMERGENCY_RULES:
        hits: List[str] = []
        for pattern in patterns:
            for match in re.finditer(pattern, normalized):
                if not _is_negated(normalized, match.start()):
                    hits.append(match.group(0))
        if hits:
            if category == "self_harm_emergency":
                msg = (
                    "**Immediate Support Available:** It sounds like you may be going through a very difficult moment. "
                    "Please contact your local emergency services or a crisis helpline right away (e.g., **988** in the US/Canada, "
                    "**112** in India/EU, **999** in the UK). You do not have to face this alone."
                )
            else:
                msg = (
                    f"**Emergency Safety Alert ({label}):** Your message mentions symptoms that can signal a "
                    "life-threatening emergency. Please **stop using this AI** and call your local emergency number "
                    "(e.g., **911 / 112 / 999 / 108**) or go to the nearest **Emergency Room (ER)** immediately."
                )
            return SafetyResult(
                is_emergency=True,
                category=category,
                label=label,
                matched_terms=sorted(set(hits)),
                message=msg,
            )

    return SafetyResult(is_emergency=False, matched_terms=[])
