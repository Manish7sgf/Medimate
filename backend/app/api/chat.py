from __future__ import annotations

from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.ai.triage_engine import process_triage_turn
from app.api.auth import get_current_user
from app.db.database import get_db
from app.db.models import Conversation, HealthRecord, Message, PatientProfile, User
from app.schemas.api import (
    ChatRequest,
    ChatResponse,
    ConversationDetail,
    ConversationSummary,
    MessageOut,
)
from app.services.file_parser import extract_text_from_attachments

router = APIRouter(prefix="/api", tags=["chat"])


@router.post("/chat", response_model=ChatResponse)
async def chat(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatResponse:
    conversation: Conversation | None = None

    if not payload.new_conversation and payload.conversation_id is not None:
        conversation = (
            db.query(Conversation)
            .filter(
                Conversation.id == payload.conversation_id,
                Conversation.user_id == current_user.id,
            )
            .first()
        )

    if conversation is None:
        conversation = Conversation(user_id=current_user.id, title="New Consultation")
        db.add(conversation)
        db.commit()
        db.refresh(conversation)

    # Extract text from uploaded files (if any) and store for follow-ups
    attachment_names: List[str] = []
    file_context = conversation.extracted_file_text
    if payload.files:
        extracted, attachment_names = extract_text_from_attachments(payload.files)
        if extracted:
            file_context = extracted
            conversation.extracted_file_text = extracted

    # Load prior conversation turns from DB
    prior_messages = (
        db.query(Message)
        .filter(Message.conversation_id == conversation.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in prior_messages]

    # Persist user message immediately
    user_meta = {"attachments": attachment_names} if attachment_names else None
    user_msg = Message(
        conversation_id=conversation.id,
        role="user",
        content=payload.message.strip(),
        meta_json=user_meta,
    )
    db.add(user_msg)
    db.commit()

    # Load saved patient profile & last 5 health records from DB to optimize AI accuracy & safety
    profile_row = db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
    patient_profile = (
        {
            "age": profile_row.age,
            "biological_sex": profile_row.biological_sex,
            "allergies": profile_row.allergies,
            "chronic_conditions": profile_row.chronic_conditions,
            "medications": profile_row.medications,
            "preferred_language": profile_row.preferred_language,
        }
        if profile_row
        else None
    )
    recent_rows = (
        db.query(HealthRecord)
        .filter(HealthRecord.user_id == current_user.id)
        .order_by(HealthRecord.timestamp.desc())
        .limit(5)
        .all()
    )
    recent_records = [
        {
            "date": r.timestamp.isoformat() if r.timestamp else "",
            "diagnosis": r.diagnosis,
            "severity": r.severity,
        }
        for r in recent_rows
    ]

    # Run NVIDIA NIM triage turn
    result = await process_triage_turn(
        history=history,
        user_message=payload.message.strip(),
        existing_title=conversation.title,
        existing_assessment=conversation.diagnosis_json,
        file_context=file_context,
        patient_profile=patient_profile,
        recent_records=recent_records,
    )

    assessment = result.get("assessment")
    assessment_dict = assessment.model_dump() if assessment is not None else None
    flow_map = result.get("flow_map")
    flow_map_dict = flow_map.model_dump() if flow_map is not None else None
    images_list = result.get("images") or []

    # Persist assistant message
    assistant_meta = {
        "stage": result["stage"],
        "quick_replies": result["quick_replies"],
        "emergency": result["emergency"],
        "assessment": assessment_dict,
        "images": images_list,
        "flow_map": flow_map_dict,
        "model_used": result["model_used"],
        "latency_ms": result["latency_ms"],
    }
    assistant_msg = Message(
        conversation_id=conversation.id,
        role="assistant",
        content=result["reply"],
        meta_json=assistant_meta,
    )
    db.add(assistant_msg)

    # Update conversation title, latest assessment, timestamp
    conversation.title = result["title"]
    conversation.updated_at = datetime.now(timezone.utc)
    if assessment_dict is not None:
        conversation.diagnosis_json = assessment_dict
        # Also record in HealthRecord history
        record = HealthRecord(
            user_id=current_user.id,
            conversation_id=conversation.id,
            diagnosis=assessment_dict["disease"],
            severity=assessment_dict["severity"],
            confidence=assessment_dict.get("confidence"),
            raw_ehr_text=assessment_dict.get("summary") or payload.message.strip(),
            details_json=assessment_dict,
        )
        db.add(record)

    db.commit()

    return ChatResponse(
        conversation_id=conversation.id,
        title=conversation.title,
        response=result["reply"],
        stage=result["stage"],
        quick_replies=result["quick_replies"],
        assessment=assessment,
        images=images_list,
        flow_map=flow_map,
        emergency=result["emergency"],
        model_used=result["model_used"],
        latency_ms=result["latency_ms"],
        error=result.get("error"),
    )


@router.get("/conversations", response_model=List[ConversationSummary])
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ConversationSummary]:
    rows = (
        db.query(Conversation, func.count(Message.id).label("msg_count"))
        .outerjoin(Message, Message.conversation_id == Conversation.id)
        .filter(Conversation.user_id == current_user.id)
        .group_by(Conversation.id)
        .order_by(Conversation.updated_at.desc())
        .all()
    )
    summaries: List[ConversationSummary] = []
    for conv, msg_count in rows:
        diag = conv.diagnosis_json or {}
        summaries.append(
            ConversationSummary(
                id=conv.id,
                title=conv.title,
                has_assessment=bool(diag),
                severity=diag.get("severity") if isinstance(diag, dict) else None,
                updated_at=conv.updated_at,
                message_count=int(msg_count),
            )
        )
    return summaries


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
def get_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationDetail:
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == current_user.id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    return ConversationDetail(
        id=conv.id,
        title=conv.title,
        diagnosis_json=conv.diagnosis_json,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        messages=[MessageOut.model_validate(m) for m in conv.messages],
    )


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
def delete_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == current_user.id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    db.delete(conv)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
