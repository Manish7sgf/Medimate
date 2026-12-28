from __future__ import annotations

from typing import Dict, Optional

# Consolidated patient education database (migrated from disease_knowledge_base.py)
DISEASE_EDUCATION: Dict[str, Dict] = {
    "common cold": {
        "name": "Common Cold",
        "timeline": "Usually improves within 7-10 days (peak symptoms days 3-5).",
        "care_steps": [
            "Rest 7-8 hours per night and avoid strenuous exertion.",
            "Drink plenty of warm fluids (water, herbal tea, clear broth).",
            "Use saline nasal spray or a cool-mist humidifier for congestion.",
            "Gargle with warm salt water for a sore throat; honey can soothe cough (adults & children >1 yr).",
        ],
        "warning_signs": [
            "Symptoms lasting more than 10 days or worsening after improving",
            "Fever above 102°F (38.9°C)",
            "Shortness of breath, chest pain, or severe ear/sinus pain",
        ],
        "prevention": [
            "Wash hands frequently with soap and water.",
            "Avoid touching your eyes, nose, and mouth.",
            "Cover coughs and sneezes and get adequate sleep.",
        ],
    },
    "influenza": {
        "name": "Influenza (Flu)",
        "timeline": "Fever typically lasts 3-5 days; fatigue may linger 1-2 weeks.",
        "care_steps": [
            "Rest completely and isolate to prevent spreading the virus.",
            "Hydrate consistently with water, electrolyte drinks, or warm soup.",
            "Consider OTC fever/pain reducers (acetaminophen or ibuprofen) as directed.",
            "Consult a doctor promptly if high-risk—antivirals work best within 48 hours of onset.",
        ],
        "warning_signs": [
            "Difficulty breathing, chest pain, or persistent high fever (>103°F / 39.4°C)",
            "Dizziness, confusion, or bluish lips/face",
            "Symptoms that improve then suddenly worsen",
        ],
        "prevention": [
            "Receive an annual influenza vaccine.",
            "Wash hands regularly and stay home while febrile.",
        ],
    },
    "viral fever": {
        "name": "Viral Fever",
        "timeline": "Most mild viral fevers resolve within 3-5 days with supportive care.",
        "care_steps": [
            "Get ample rest and drink plenty of fluids to prevent dehydration.",
            "Use light clothing and lukewarm sponging if uncomfortable.",
            "OTC antipyretics (acetaminophen/paracetamol) can help reduce fever as directed.",
        ],
        "warning_signs": [
            "Fever persisting beyond 4-5 days or exceeding 103°F (39.4°C)",
            "Rash, stiff neck, severe headache, or persistent vomiting",
            "Signs of dehydration (dark urine, dizziness, very low urine output)",
        ],
        "prevention": [
            "Practice good hand hygiene and avoid close contact with sick individuals.",
            "Protect against mosquito-borne illnesses where endemic.",
        ],
    },
    "myalgia": {
        "name": "Myalgia (Muscle Pain)",
        "timeline": "Usually improves within 1-2 weeks with rest and gentle care.",
        "care_steps": [
            "Rest the affected muscles and avoid strenuous activity for 2-3 days.",
            "Apply ice for the first 24-48 hours after strain, then warm compress for 15-20 minutes.",
            "Stay hydrated and try gentle stretching without forcing range of motion.",
            "OTC pain relievers (ibuprofen or acetaminophen) can help as directed.",
        ],
        "warning_signs": [
            "Pain lasting longer than 4 weeks or rapidly worsening",
            "Severe swelling, redness, warmth, or high fever",
            "Muscle weakness, dark urine, or pain after significant trauma",
        ],
        "prevention": [
            "Warm up before exercise and stretch afterward.",
            "Stay hydrated and maintain good ergonomic posture.",
        ],
    },
    "pneumonia": {
        "name": "Pneumonia",
        "timeline": "Mild cases recover in 1-2 weeks with medical treatment; more severe cases take longer.",
        "care_steps": [
            "Seek prompt evaluation by a physician for listening to lungs / chest X-ray.",
            "Take any prescribed antibiotics or antivirals exactly as directed.",
            "Rest, hydrate well, and monitor temperature and breathing closely.",
        ],
        "warning_signs": [
            "Shortness of breath even at rest or sharp chest pain when breathing",
            "Persistent high fever or confusion",
            "Coughing up blood or rapidly worsening fatigue",
        ],
        "prevention": [
            "Stay up to date with pneumococcal and flu vaccinations.",
            "Avoid smoking and practice regular hand hygiene.",
        ],
    },
    "migraine": {
        "name": "Migraine",
        "timeline": "Typically lasts 4-72 hours if untreated.",
        "care_steps": [
            "Rest in a quiet, dark room and apply a cool compress to your forehead.",
            "Hydrate and consider OTC pain relief early in the attack (as directed).",
            "Track triggers (sleep changes, skipped meals, stress, caffeine, bright light).",
        ],
        "warning_signs": [
            "Sudden 'thunderclap' headache (worst headache of your life)",
            "Headache with fever, stiff neck, confusion, vision loss, or weakness",
            "New severe headaches starting after age 50",
        ],
        "prevention": [
            "Maintain consistent sleep, meals, and hydration.",
            "Consult a doctor about preventive options if attacks are frequent.",
        ],
    },
    "gastroenteritis": {
        "name": "Acute Gastroenteritis",
        "timeline": "Most viral stomach bugs improve within 2-4 days.",
        "care_steps": [
            "Prioritize oral rehydration salts (ORS), water, and clear broths in small frequent sips.",
            "Gradually reintroduce bland foods (rice, bananas, toast, oatmeal).",
            "Avoid dairy, caffeine, alcohol, and spicy/greasy foods until recovered.",
        ],
        "warning_signs": [
            "Inability to keep fluids down for more than 24 hours",
            "Severe abdominal pain, high fever, or bloody stools",
            "Signs of severe dehydration (fainting, extreme thirst, no urination)",
        ],
        "prevention": [
            "Wash hands thoroughly before eating and after using the restroom.",
            "Practice safe food handling and drink clean water.",
        ],
    },
}


def get_education_for_condition(condition_name: str) -> Optional[Dict]:
    if not condition_name:
        return None
    key = condition_name.lower().strip()
    if key in DISEASE_EDUCATION:
        return DISEASE_EDUCATION[key]
    for name, info in DISEASE_EDUCATION.items():
        if name in key or key in name:
            return info
    return None
