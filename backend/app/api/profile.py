from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.db.database import get_db
from app.db.models import PatientProfile, User
from app.schemas.api import PatientProfileIn, PatientProfileOut

router = APIRouter(prefix="/api/profile", tags=["profile"])


@router.get("", response_model=PatientProfileOut)
def get_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PatientProfileOut:
    profile = db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
    if not profile:
        return PatientProfileOut()
    return PatientProfileOut.model_validate(profile)


@router.put("", response_model=PatientProfileOut)
def upsert_profile(
    payload: PatientProfileIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PatientProfileOut:
    profile = db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
    if not profile:
        profile = PatientProfile(user_id=current_user.id)
        db.add(profile)

    profile.age = payload.age
    profile.biological_sex = payload.biological_sex.strip() if payload.biological_sex else None
    profile.allergies = payload.allergies.strip() if payload.allergies else None
    profile.chronic_conditions = payload.chronic_conditions.strip() if payload.chronic_conditions else None
    profile.medications = payload.medications.strip() if payload.medications else None
    profile.preferred_language = payload.preferred_language.strip() or "English"

    db.commit()
    db.refresh(profile)
    return PatientProfileOut.model_validate(profile)
