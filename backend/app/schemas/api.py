from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


# --- Auth ---
class UserRegister(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    password: str = Field(..., min_length=6, max_length=128)
    email: Optional[str] = Field(default=None, max_length=255)


class UserOut(BaseModel):
    id: int
    username: str
    email: Optional[str] = None
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class PatientProfileIn(BaseModel):
    age: Optional[int] = Field(default=None, ge=0, le=120)
    biological_sex: Optional[str] = Field(default=None, max_length=32)
    allergies: Optional[str] = Field(default=None, max_length=500)
    chronic_conditions: Optional[str] = Field(default=None, max_length=500)
    medications: Optional[str] = Field(default=None, max_length=500)
    preferred_language: str = Field(default="English", max_length=32)


class PatientProfileOut(PatientProfileIn):
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Files ---
class FileAttachment(BaseModel):
    name: str = Field(..., max_length=255)
    size: int = Field(default=0, ge=0)
    type: str = Field(default="application/octet-stream", max_length=128)
    content: str  # base64 or data URI


# --- Clinical Assessment ---
class DifferentialItem(BaseModel):
    condition: str
    probability: Optional[int] = Field(default=None, ge=0, le=100)
    reason: Optional[str] = None


class AssessmentData(BaseModel):
    disease: str
    severity: Literal["mild", "moderate", "severe", "emergency", "unknown"] = "mild"
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    confidence_label: Literal["high", "medium", "low", "very_low"] = "low"
    summary: Optional[str] = None
    reasoning: Optional[str] = None
    symptoms: List[str] = Field(default_factory=list)
    differential_diagnoses: List[DifferentialItem] = Field(default_factory=list)
    care_steps: List[str] = Field(default_factory=list)
    warning_signs: List[str] = Field(default_factory=list)
    timeline: Optional[str] = None
    prevention: List[str] = Field(default_factory=list)


# --- Chat ---
class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: Optional[int] = None
    files: Optional[List[FileAttachment]] = None
    new_conversation: bool = False


class ImageItem(BaseModel):
    title: str
    query: str
    url: str
    source_url: str


class FlowStep(BaseModel):
    title: str
    detail: str
    badge: Optional[str] = None


class FlowMapData(BaseModel):
    title: str
    steps: List[FlowStep] = Field(default_factory=list)


class ChatResponse(BaseModel):
    conversation_id: int
    title: str
    response: str
    stage: Literal["gathering", "assessment", "education", "followup", "emergency"] = "gathering"
    quick_replies: List[str] = Field(default_factory=list)
    assessment: Optional[AssessmentData] = None
    images: List[ImageItem] = Field(default_factory=list)
    flow_map: Optional[FlowMapData] = None
    emergency: bool = False
    model_used: str = ""
    latency_ms: int = 0
    error: Optional[str] = None


class MessageOut(BaseModel):
    id: int
    role: str
    content: str
    meta_json: Optional[Dict[str, Any]] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ConversationSummary(BaseModel):
    id: int
    title: str
    has_assessment: bool = False
    severity: Optional[str] = None
    updated_at: datetime
    message_count: int = 0


class ConversationDetail(BaseModel):
    id: int
    title: str
    diagnosis_json: Optional[Dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime
    messages: List[MessageOut] = Field(default_factory=list)


# --- Health Records ---
class HealthRecordOut(BaseModel):
    id: int
    conversation_id: Optional[int] = None
    diagnosis: str
    severity: str
    confidence: Optional[float] = None
    raw_ehr_text: Optional[str] = None
    details_json: Optional[Dict[str, Any]] = None
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)
