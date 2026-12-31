from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

from app.ai.education import get_education_for_condition
from app.ai.nvidia_client import nim_client
from app.ai.prompts import SYSTEM_PROMPT
from app.ai.safety import screen_red_flags
from app.core.config import get_settings
from app.schemas.api import AssessmentData, DifferentialItem, FlowMapData, FlowStep
from app.services.image_search import fetch_online_images

logger = logging.getLogger(__name__)


@dataclass
class ThinkingProfile:
    """Adaptive inference profile tuned per conversation stage & situation."""

    mode: str
    enable_thinking: bool
    max_tokens: int
    temperature: float
    history_limit: int


_GREETING_RE = re.compile(
    r"^\s*(?:hi+|hey+|hello+|good\s+(?:morning|afternoon|evening)|thanks?|thank\s+you|ok(?:ay)?|bye|vanakkam|namaste)[!.?\s]*$",
    re.IGNORECASE,
)

_DEEP_CLINICAL_RE = re.compile(
    r"\b(?:report|lab|blood\s+test|x[- ]?ray|mri|ct\s+scan|prescription|medication|dosage|interaction|allergy|"
    r"diagnos(?:e|is)|possible\s+conditions|differential|chronic|diabetes|hypertension|asthma|thyroid|kidney|liver|"
    r"heart|pregnant|pregnancy|severe|worsening|persisting|weeks?|months?)\b",
    re.IGNORECASE,
)

_VISUAL_PLAN_RE = re.compile(
    r"\b(?:image|images|photo|photos|picture|pictures|visual|exercise|exercises|workout|workouts|stretch|stretches|"
    r"yoga|diet|meal|food|nutrition|routine|plan|table|chart|flow|flowchart|flow\s*map|diagram|schedule|tips)\b",
    re.IGNORECASE,
)

_DURATION_RE = re.compile(r"\b(?:\d+\s*(?:hour|hr|day|week|month|year)s?|yesterday|since|tonight|today|morning)\b", re.IGNORECASE)


def select_thinking_profile(
    user_message: str,
    history_len: int,
    has_existing_assessment: bool,
    has_file_context: bool,
) -> ThinkingProfile:
    """
    Choose optimal reasoning depth, token budget, temperature, and context window:
    - greeting:       instant (~1-2s), minimal tokens, no reasoning trace
    - deep_clinical:  reasoning enabled + high token budget for reports, complex multi-symptom assessments
    - education:      balanced non-thinking follow-up after an assessment is already made
    - fast_gathering: crisp, low-latency follow-up questions while gathering symptoms
    """
    text = user_message.strip()

    if _GREETING_RE.match(text) and not has_file_context:
        return ThinkingProfile(
            mode="greeting",
            enable_thinking=False,
            max_tokens=300,
            temperature=0.4,
            history_limit=4,
        )

    needs_deep_reasoning = (
        has_file_context
        or bool(_DEEP_CLINICAL_RE.search(text))
        or (not has_existing_assessment and history_len >= 4)
        or (
            not has_existing_assessment
            and len(text.split()) >= 14
            and bool(_DURATION_RE.search(text))
        )
    )
    if needs_deep_reasoning:
        return ThinkingProfile(
            mode="deep_clinical",
            enable_thinking=True,
            max_tokens=2800,
            temperature=0.15,
            history_limit=12,
        )

    if has_existing_assessment or _VISUAL_PLAN_RE.search(text):
        return ThinkingProfile(
            mode="education",
            enable_thinking=False,
            max_tokens=2048,
            temperature=0.3,
            history_limit=8,
        )

    return ThinkingProfile(
        mode="fast_gathering",
        enable_thinking=False,
        max_tokens=650,
        temperature=0.25,
        history_limit=8,
    )


def _sanitize_quick_replies(raw_replies: List[str], stage: str) -> List[str]:
    """
    Keep quick replies convenient for patients:
    - Filter out lazy question chips (ending in '?') during gathering so users tap ANSWERS, not questions.
    - Keep up to 4 concise options.
    """
    cleaned = [str(q).strip() for q in raw_replies if str(q).strip()]
    if stage == "gathering":
        answers = [q for q in cleaned if not q.endswith("?")]
        if answers:
            return answers[:4]
        return ["Mild symptoms", "Moderate symptoms", "Severe symptoms", "No other symptoms"]
    return cleaned[:4]


def _normalize_reply_markdown(raw: str) -> str:
    """Split inline `(1) ... , and (2) ...` patterns into clean stacked Markdown list lines."""
    if not raw:
        return raw
    return re.sub(
        r"(?:,\s*and\s+|\s+and\s+|[:?!.;,]\s*)(?:\((\d{1,2})\)|\[(\d{1,2})\]|(\d{1,2})[.)])\s+([A-Za-z*\"'`])",
        lambda m: (
            (m.group(0)[0] if m.group(0)[0] in ":?!." else "")
            + ("\n\n" if (m.group(1) or m.group(2) or m.group(3)) == "1" else "\n")
            + f"{m.group(1) or m.group(2) or m.group(3)}. "
            + (m.group(4).upper() if m.group(4).islower() else m.group(4))
        ),
        raw.replace("\r\n", "\n"),
    )


def _confidence_label(score: float) -> str:
    if score >= 0.75:
        return "high"
    if score >= 0.55:
        return "medium"
    if score >= 0.35:
        return "low"
    return "very_low"


def _recover_reply_from_truncated_json(raw_text: str) -> Optional[str]:
    """
    If an LLM response is truncated mid-JSON (e.g. hit max_tokens),
    extract the human-readable 'reply' string so raw JSON is never shown to the user.
    """
    stripped = raw_text.lstrip()
    if not stripped.startswith("{") or '"reply"' not in stripped:
        return None
    # Match everything after `"reply": "` up to an unescaped closing quote or end of string
    match = re.search(r'"reply"\s*:\s*"((?:\\.|[^"\\])*)', stripped, flags=re.DOTALL)
    if not match:
        return None
    extracted = match.group(1)
    # Safely unescape JSON string escapes
    extracted = (
        extracted.replace("\\n", "\n")
        .replace("\\t", "\t")
        .replace('\\"', '"')
        .replace("\\\\", "\\")
        .strip()
    )
    return extracted or None


def _extract_json_object(raw_text: str) -> Optional[Dict[str, Any]]:
    """Parse JSON from NIM response, handling optional markdown code fences."""
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)

    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if not match:
            return None
        try:
            parsed = json.loads(match.group(0))
            return parsed if isinstance(parsed, dict) else None
        except json.JSONDecodeError:
            return None


def _normalize_flow_map(raw: Optional[Dict[str, Any]]) -> Optional[FlowMapData]:
    if not raw or not isinstance(raw, dict):
        return None
    title = str(raw.get("title") or "").strip()
    steps: List[FlowStep] = []
    for item in (raw.get("steps") or [])[:6]:
        if isinstance(item, dict) and item.get("title") and item.get("detail"):
            steps.append(
                FlowStep(
                    title=str(item["title"]).strip()[:60],
                    detail=str(item["detail"]).strip()[:180],
                    badge=str(item["badge"]).strip()[:24] if item.get("badge") else None,
                )
            )
    if not title or len(steps) < 2:
        return None
    return FlowMapData(title=title[:80], steps=steps)


def _normalize_assessment(raw: Optional[Dict[str, Any]]) -> Optional[AssessmentData]:
    if not raw or not isinstance(raw, dict):
        return None
    disease = str(raw.get("disease") or "").strip()
    if not disease:
        return None

    severity = str(raw.get("severity") or "mild").lower().strip()
    if severity not in {"mild", "moderate", "severe", "emergency", "unknown"}:
        severity = "unknown"

    try:
        confidence = float(raw.get("confidence", 0.5))
    except (TypeError, ValueError):
        confidence = 0.5
    confidence = max(0.0, min(0.95, confidence))

    # Enrich with curated education database when fields are sparse
    edu = get_education_for_condition(disease)

    care_steps = [str(x).strip() for x in (raw.get("care_steps") or []) if str(x).strip()]
    warning_signs = [str(x).strip() for x in (raw.get("warning_signs") or []) if str(x).strip()]
    prevention = [str(x).strip() for x in (raw.get("prevention") or []) if str(x).strip()]
    timeline = str(raw.get("timeline") or "").strip() or None

    if edu:
        if not care_steps:
            care_steps = edu.get("care_steps", [])
        if not warning_signs:
            warning_signs = edu.get("warning_signs", [])
        if not prevention:
            prevention = edu.get("prevention", [])
        if not timeline:
            timeline = edu.get("timeline")

    diffs: List[DifferentialItem] = []
    for item in (raw.get("differential_diagnoses") or [])[:4]:
        if isinstance(item, dict) and item.get("condition"):
            prob = item.get("probability")
            try:
                prob_int = max(0, min(100, int(prob))) if prob is not None else None
            except (TypeError, ValueError):
                prob_int = None
            diffs.append(
                DifferentialItem(
                    condition=str(item["condition"]).strip(),
                    probability=prob_int,
                    reason=str(item.get("reason")).strip() if item.get("reason") else None,
                )
            )
        elif isinstance(item, str) and item.strip():
            diffs.append(DifferentialItem(condition=item.strip()))

    return AssessmentData(
        disease=disease,
        severity=severity,  # type: ignore[arg-type]
        confidence=round(confidence, 2),
        confidence_label=_confidence_label(confidence),  # type: ignore[arg-type]
        summary=str(raw.get("summary") or "").strip() or None,
        reasoning=str(raw.get("reasoning") or "").strip() or None,
        symptoms=[str(s).strip() for s in (raw.get("symptoms") or []) if str(s).strip()],
        differential_diagnoses=diffs,
        care_steps=care_steps,
        warning_signs=warning_signs,
        timeline=timeline,
        prevention=prevention,
    )


def _derive_title(user_message: str, existing_title: str) -> str:
    if existing_title and existing_title != "New Consultation":
        return existing_title
    cleaned = re.sub(r"\s+", " ", user_message).strip()
    if len(cleaned) <= 46:
        return cleaned.capitalize() if cleaned else "New Consultation"
    return cleaned[:43].rsplit(" ", 1)[0] + "..."


def build_patient_context_block(
    patient_profile: Optional[Dict[str, Any]] = None,
    recent_records: Optional[List[Dict[str, Any]]] = None,
) -> Optional[str]:
    """Build a concise longitudinal patient context string from the DB for NVIDIA NIM."""
    lines: List[str] = []
    if patient_profile:
        bits: List[str] = []
        if patient_profile.get("age") is not None:
            bits.append(f"Age: {patient_profile['age']}")
        if patient_profile.get("biological_sex"):
            bits.append(f"Sex: {patient_profile['biological_sex']}")
        if patient_profile.get("preferred_language"):
            bits.append(f"Preferred language: {patient_profile['preferred_language']}")
        if bits:
            lines.append("Demographics: " + ", ".join(bits))
        if patient_profile.get("allergies"):
            lines.append(f"Allergies: {patient_profile['allergies']}")
        if patient_profile.get("chronic_conditions"):
            lines.append(f"Chronic conditions: {patient_profile['chronic_conditions']}")
        if patient_profile.get("medications"):
            lines.append(f"Current medications: {patient_profile['medications']}")

    if recent_records:
        rec_lines = []
        for rec in recent_records[:5]:
            date_str = str(rec.get("date", ""))[:10]
            rec_lines.append(
                f"- {date_str}: {rec.get('diagnosis', 'Unknown')} (severity: {rec.get('severity', 'unknown')})"
            )
        if rec_lines:
            lines.append("Recent past assessments:\n" + "\n".join(rec_lines))

    return "\n".join(lines) if lines else None


async def process_triage_turn(
    history: List[Dict[str, str]],
    user_message: str,
    existing_title: str = "New Consultation",
    existing_assessment: Optional[Dict[str, Any]] = None,
    file_context: Optional[str] = None,
    patient_profile: Optional[Dict[str, Any]] = None,
    recent_records: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Run one turn of clinical triage:
    1. Deterministic emergency red-flag check (<5ms)
    2. Build bounded context window for NVIDIA NIM
    3. Call NVIDIA NIM with JSON-structured output
    4. Validate & enrich assessment with curated patient education
    """
    title = _derive_title(user_message, existing_title)

    # 1. Pre-LLM safety guardrail
    safety = screen_red_flags(user_message)
    if safety.is_emergency:
        emergency_assessment = AssessmentData(
            disease=safety.label or "Medical Emergency",
            severity="emergency",
            confidence=0.95,
            confidence_label="high",
            summary="Emergency red-flag symptoms detected in patient message.",
            symptoms=safety.matched_terms,
            warning_signs=["Seek immediate emergency care / call local emergency services."],
            care_steps=["Do not wait for symptoms to pass.", "Have someone stay with you while seeking care."],
        )
        return {
            "title": title,
            "reply": safety.message,
            "stage": "emergency",
            "quick_replies": ["Emergency numbers", "I am safe now, continue"],
            "assessment": emergency_assessment,
            "emergency": True,
            "model_used": "safety-guardrail-v1",
            "latency_ms": 1,
            "error": None,
        }

    settings = get_settings()
    if not settings.nvidia_configured:
        return {
            "title": title,
            "reply": (
                "NVIDIA NIM is not configured yet. Please set `NVIDIA_API_KEY` (from build.nvidia.com) "
                "in your `.env` file and restart the backend to enable live AI clinical triage."
            ),
            "stage": "gathering",
            "quick_replies": [],
            "assessment": None,
            "emergency": False,
            "model_used": "unconfigured",
            "latency_ms": 0,
            "error": "NVIDIA_API_KEY_MISSING",
        }

    # 2. Select adaptive thinking & token profile for this exact situation
    profile = select_thinking_profile(
        user_message=user_message,
        history_len=len(history),
        has_existing_assessment=existing_assessment is not None,
        has_file_context=bool(file_context),
    )

    messages: List[Dict[str, str]] = [{"role": "system", "content": SYSTEM_PROMPT}]

    patient_context = build_patient_context_block(patient_profile, recent_records)
    if patient_context and profile.mode != "greeting":
        messages.append(
            {
                "role": "system",
                "content": (
                    "PATIENT LONGITUDINAL CONTEXT (saved in database — factor into safety, "
                    "drug/allergy awareness, chronic risk, and avoid re-asking known facts):\n"
                    f"{patient_context}"
                ),
            }
        )

    if existing_assessment and profile.mode != "greeting":
        messages.append(
            {
                "role": "system",
                "content": (
                    f"PREVIOUS ASSESSMENT IN THIS CONSULTATION:\n{json.dumps(existing_assessment)}\n"
                    "Use this context for follow-up or education questions."
                ),
            }
        )

    if file_context:
        messages.append(
            {
                "role": "system",
                "content": f"UPLOADED MEDICAL DOCUMENT CONTENT (use for patient questions):\n{file_context[:6000]}",
            }
        )

    for item in history[-profile.history_limit :]:
        role = item.get("role")
        content = item.get("content", "")
        if role in ("user", "assistant") and content:
            messages.append({"role": role, "content": content})

    messages.append({"role": "user", "content": user_message})

    # 3. Call NVIDIA NIM with the selected adaptive profile
    try:
        raw_content, model_used, latency_ms, _usage = await nim_client.chat_completion(
            messages,
            json_mode=True,
            enable_thinking=profile.enable_thinking,
            temperature=profile.temperature,
            max_tokens=profile.max_tokens,
        )
    except Exception as exc:
        logger.exception("NVIDIA NIM request failed")
        return {
            "title": title,
            "reply": (
                "I'm temporarily unable to reach the NVIDIA NIM clinical engine. "
                "Please try again in a moment. If your symptoms are urgent or worsening, contact a doctor immediately."
            ),
            "stage": "gathering",
            "quick_replies": ["Try again"],
            "assessment": None,
            "emergency": False,
            "model_used": settings.NVIDIA_MODEL,
            "latency_ms": 0,
            "error": str(exc),
        }

    # 4. Parse & validate structured JSON
    parsed = _extract_json_object(raw_content)
    if not parsed:
        # Never show raw/truncated JSON to the user
        recovered = _recover_reply_from_truncated_json(raw_content)
        if recovered:
            return {
                "title": title,
                "reply": recovered,
                "stage": "followup" if existing_assessment else "education",
                "quick_replies": ["Tell me more", "Warning signs?", "Home care tips"],
                "assessment": None,
                "images": [],
                "flow_map": None,
                "emergency": False,
                "model_used": model_used,
                "latency_ms": latency_ms,
                "error": None,
            }
        if raw_content and not raw_content.lstrip().startswith("{"):
            return {
                "title": title,
                "reply": raw_content,
                "stage": "followup" if existing_assessment else "gathering",
                "quick_replies": ["Tell me more", "Warning signs?", "Home care tips"],
                "assessment": None,
                "images": [],
                "flow_map": None,
                "emergency": False,
                "model_used": model_used,
                "latency_ms": latency_ms,
                "error": None,
            }
        return {
            "title": title,
            "reply": "I received an incomplete response while reviewing your message. Please click **Try again** so I can analyze it properly.",
            "stage": "gathering",
            "quick_replies": ["Try again"],
            "assessment": None,
            "images": [],
            "flow_map": None,
            "emergency": False,
            "model_used": model_used,
            "latency_ms": latency_ms,
            "error": "EMPTY_MODEL_RESPONSE",
        }

    stage = str(parsed.get("stage") or "gathering").lower().strip()
    if stage not in {"gathering", "assessment", "education", "followup"}:
        stage = "gathering"

    reply = str(parsed.get("reply") or "").strip()
    if not reply:
        reply = "Thank you for sharing. How long have you had these symptoms, and how severe are they?"
    reply = _normalize_reply_markdown(reply)

    quick_replies = _sanitize_quick_replies(parsed.get("quick_replies") or [], stage)

    assessment = _normalize_assessment(parsed.get("assessment"))
    if assessment and stage == "gathering":
        stage = "assessment"

    flow_map = _normalize_flow_map(parsed.get("flow_map"))

    # Fetch verified online images when the model supplies helpful queries
    raw_queries = [str(q).strip() for q in (parsed.get("image_queries") or []) if str(q).strip()]
    images = await fetch_online_images(raw_queries, max_images=3) if raw_queries else []

    return {
        "title": title,
        "reply": reply,
        "stage": stage,
        "quick_replies": quick_replies,
        "assessment": assessment,
        "images": images,
        "flow_map": flow_map,
        "emergency": bool(assessment and assessment.severity == "emergency"),
        "model_used": model_used,
        "latency_ms": latency_ms,
        "error": None,
    }
