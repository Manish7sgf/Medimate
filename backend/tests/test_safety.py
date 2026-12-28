from app.ai.safety import screen_red_flags


def test_detects_chest_pain_emergency():
    res = screen_red_flags("I am having severe chest pain and sweating")
    assert res.is_emergency is True
    assert res.category == "cardiac_emergency"


def test_detects_breathing_emergency():
    res = screen_red_flags("I have difficulty breathing right now")
    assert res.is_emergency is True
    assert res.category == "breathing_emergency"


def test_respects_negated_red_flag():
    res = screen_red_flags("I have a mild cough, no chest pain and no difficulty breathing")
    assert res.is_emergency is False


def test_normal_symptom_not_emergency():
    res = screen_red_flags("I have had a mild sore throat and runny nose for 2 days")
    assert res.is_emergency is False
