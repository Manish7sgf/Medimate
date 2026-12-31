from app.ai.triage_engine import _confidence_label, _derive_title, _extract_json_object, _normalize_assessment


def test_extract_json_from_fenced_block():
    raw = """```json
    {"stage": "gathering", "reply": "How long?", "quick_replies": ["1 day", "3 days"]}
    ```"""
    parsed = _extract_json_object(raw)
    assert parsed is not None
    assert parsed["stage"] == "gathering"
    assert parsed["quick_replies"] == ["1 day", "3 days"]


def test_normalize_assessment_enriches_education():
    data = _normalize_assessment(
        {
            "disease": "Common Cold",
            "severity": "mild",
            "confidence": 0.81,
            "symptoms": ["runny nose", "sore throat"],
        }
    )
    assert data is not None
    assert data.confidence_label == "high"
    assert len(data.care_steps) > 0
    assert data.timeline is not None


def test_confidence_labels():
    assert _confidence_label(0.82) == "high"
    assert _confidence_label(0.60) == "medium"
    assert _confidence_label(0.40) == "low"
    assert _confidence_label(0.20) == "very_low"


def test_derive_title_preserves_existing():
    assert _derive_title("new message", "Fever & Cough") == "Fever & Cough"
    assert _derive_title("i have a headache since yesterday", "New Consultation") == "I have a headache since yesterday"


def test_adaptive_thinking_profiles():
    from app.ai.triage_engine import select_thinking_profile

    greet = select_thinking_profile("hi", history_len=0, has_existing_assessment=False, has_file_context=False)
    assert greet.mode == "greeting"
    assert greet.enable_thinking is False
    assert greet.max_tokens == 300

    gather = select_thinking_profile("Dry cough and fatigue for 5 days", history_len=0, has_existing_assessment=False, has_file_context=False)
    assert gather.mode == "fast_gathering"
    assert gather.enable_thinking is False

    report = select_thinking_profile("Explain my CBC report", history_len=0, has_existing_assessment=False, has_file_context=True)
    assert report.mode == "deep_clinical"
    assert report.enable_thinking is True
    assert report.max_tokens == 2800

    deep_turn = select_thinking_profile("Yes, mild fever too", history_len=4, has_existing_assessment=False, has_file_context=False)
    assert deep_turn.mode == "deep_clinical"
    assert deep_turn.enable_thinking is True

    edu = select_thinking_profile("What should I eat?", history_len=6, has_existing_assessment=True, has_file_context=False)
    assert edu.mode == "education"
    assert edu.enable_thinking is False


def test_recover_reply_from_truncated_json():
    from app.ai.triage_engine import _recover_reply_from_truncated_json

    broken = '{ "stage": "education", "reply": "Line 1\\n| Exercise | Target |\\n| Push-up | Chest |'
    recovered = _recover_reply_from_truncated_json(broken)
    assert recovered is not None
    assert recovered.startswith("Line 1\n| Exercise | Target |")
    assert not recovered.lstrip().startswith("{")


def test_normalize_inline_numbered_and_quick_replies():
    from app.ai.triage_engine import _normalize_reply_markdown, _sanitize_quick_replies

    raw = "Could you tell me: (1) What your temperature is, and (2) whether you have a cough?"
    out = _normalize_reply_markdown(raw)
    assert "\n\n1. What your temperature is" in out
    assert "\n2. Whether you have a cough?" in out

    chips = _sanitize_quick_replies(["How long have you had the fever?", "Do you have a cough?"], "gathering")
    assert all(not c.endswith("?") for c in chips)

    good = _sanitize_quick_replies(["Mild (99-100°F)", "High (102°F+)", "No other symptoms"], "gathering")
    assert good == ["Mild (99-100°F)", "High (102°F+)", "No other symptoms"]
