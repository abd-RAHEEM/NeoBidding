from typing import Literal, Optional
import uuid
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.core.config import settings
from app.services.demo_service import (
    ensure_default_suppliers,
    is_session_recently_active,
    record_session_activity,
    seed_demo_data,
)
from app.services.tasks import run_sweeper

router = APIRouter(prefix="/session", tags=["Session Guard"])


class SessionModeRequest(BaseModel):
    mode: Literal["demo", "own"]
    workspace_id: Optional[str] = None


@router.get("/status")
def get_session_status(db: Session = Depends(get_db)):
    return {
        "demo_guard_enabled": settings.DEMO_GUARD_ENABLED,
        "session_duration_seconds": 300,
        "grace_duration_seconds": 60,
        "active_recently": is_session_recently_active(
            db, max_idle_seconds=settings.IDLE_PAUSE_SECONDS
        ),
    }


@router.post("/mode")
def select_session_mode(payload: SessionModeRequest, db: Session = Depends(get_db)):
    record_session_activity(db)
    if payload.mode == "demo":
        stats = seed_demo_data(db)
        return {
            "mode": "demo",
            "workspace_id": "demo",
            "seeded": True,
            **stats,
            "message": "Demonstration workspace loaded with sample RFQs and carriers.",
        }

    ensure_default_suppliers(db)
    own_ws = payload.workspace_id if (payload.workspace_id and payload.workspace_id.startswith("own-")) else f"own-{uuid.uuid4().hex[:12]}"
    return {
        "mode": "own",
        "workspace_id": own_ws,
        "seeded": False,
        "message": "Clean workspace ready. Create your own RFQs without demo data.",
    }


@router.post("/heartbeat")
def session_heartbeat(db: Session = Depends(get_db)):
    ts = record_session_activity(db)
    # Run lightweight auction lifecycle check on active heartbeat so auctions finalize promptly
    # even when Celery Beat interval is throttled for free-tier Redis preservation.
    processed = run_sweeper(db_session=db, current_time=ts)
    return {
        "status": "active",
        "recorded_at": ts.isoformat(),
        "processed_auctions": processed,
    }


@router.post("/end")
def session_end():
    return {
        "status": "ended",
        "message": "Live session closed to preserve free-tier cloud quotas.",
    }
