import os
import pytest
from fastapi.testclient import TestClient

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-only"
os.environ["NVIDIA_API_KEY"] = ""

from app.core.config import get_settings

get_settings.cache_clear()

from app.db.database import Base, engine
from app.main import app


@pytest.fixture()
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as c:
        yield c


def test_health_endpoint(client: TestClient):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["ai_provider"] == "nvidia-nim"


def test_auth_register_login_and_me(client: TestClient):
    reg = client.post(
        "/api/auth/register",
        json={"username": "alice", "email": "alice@example.com", "password": "password123"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert token

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["username"] == "alice"

    login = client.post(
        "/api/auth/login",
        data={"username": "alice", "password": "password123"},
    )
    assert login.status_code == 200
    assert "access_token" in login.json()


def test_emergency_chat_shortcuts_and_persists_record(client: TestClient):
    reg = client.post(
        "/api/auth/register",
        json={"username": "bob", "password": "password123"},
    )
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    chat_resp = client.post(
        "/api/chat",
        json={"message": "I have severe chest pain and difficulty breathing"},
        headers=headers,
    )
    assert chat_resp.status_code == 200
    data = chat_resp.json()
    assert data["emergency"] is True
    assert data["stage"] == "emergency"
    assert data["model_used"] == "safety-guardrail-v1"

    convs = client.get("/api/conversations", headers=headers)
    assert convs.status_code == 200
    assert len(convs.json()) == 1

    recs = client.get("/api/records", headers=headers)
    assert recs.status_code == 200
    assert len(recs.json()) == 1
    assert recs.json()[0]["severity"] == "emergency"


def test_patient_profile_crud_and_neon_url_normalization(client: TestClient):
    from app.db.database import normalize_database_url

    assert normalize_database_url("postgres://u:p@host/db?sslmode=require").startswith(
        "postgresql+psycopg://"
    )
    assert normalize_database_url("postgresql://u:p@host/db?sslmode=require").startswith(
        "postgresql+psycopg://"
    )

    reg = client.post(
        "/api/auth/register",
        json={"username": "carol", "password": "password123"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    updated = client.put(
        "/api/profile",
        json={
            "age": 29,
            "biological_sex": "female",
            "allergies": "Penicillin",
            "chronic_conditions": "Asthma",
            "medications": "Albuterol inhaler",
            "preferred_language": "English",
        },
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["allergies"] == "Penicillin"

    fetched = client.get("/api/profile", headers=headers)
    assert fetched.status_code == 200
    assert fetched.json()["chronic_conditions"] == "Asthma"
