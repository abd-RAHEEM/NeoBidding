"""
Demo & Session Guard Service for Cloud Deployment.
Manages on-demand demonstration data seeding, isolated workspace scoping
("demo" vs. "own-<id>"), and lightweight session heartbeat tracking.
"""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Optional
import uuid

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models.entities import (
    AuctionEvent,
    Bid,
    BritishAuctionConfig,
    RFQ,
    RFQSupplier,
    Supplier,
)
from app.models.enums import (
    AuctionEventType,
    AuctionStatus,
    AuctionType,
    ExtensionTrigger,
)

DEMO_REFERENCE_IDS = (
    "RFQ-2026-SCHED",
    "RFQ-2026-ACTIVE",
    "RFQ-2026-LIVE",
    "RFQ-2026-CLOSED",
    "RFQ-2026-FORCE-CLOSED",
)

DEMO_CARRIERS = (
    "Maersk Line Logistics",
    "DHL Global Forwarding",
    "Blue Dart Express",
    "DB Schenker India",
    "FedEx Freight Logistics",
)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _ensure_guard_table(db: Session) -> None:
    db.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS session_guard_state (
                id INTEGER PRIMARY KEY,
                last_active_at TEXT NOT NULL
            )
            """
        )
    )


def ensure_workspace_table(db: Session) -> None:
    db.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS workspace_rfqs (
                rfq_id TEXT PRIMARY KEY,
                workspace_key TEXT NOT NULL
            )
            """
        )
    )


def assign_rfq_workspace(db: Session, rfq_id: uuid.UUID, workspace_key: str) -> None:
    """Tag an RFQ with a workspace key ('demo' or 'own-<uuid>') for isolated listing."""
    ensure_workspace_table(db)
    rid = str(rfq_id)
    existing = db.execute(
        text("SELECT rfq_id FROM workspace_rfqs WHERE rfq_id = :rid"),
        {"rid": rid},
    ).first()
    if existing:
        db.execute(
            text("UPDATE workspace_rfqs SET workspace_key = :wk WHERE rfq_id = :rid"),
            {"wk": workspace_key, "rid": rid},
        )
    else:
        db.execute(
            text("INSERT INTO workspace_rfqs (rfq_id, workspace_key) VALUES (:rid, :wk)"),
            {"rid": rid, "wk": workspace_key},
        )
    db.commit()


def get_workspace_rfq_ids(db: Session, workspace_key: str) -> list[uuid.UUID]:
    """Return all RFQ UUIDs belonging to the given workspace key."""
    ensure_workspace_table(db)
    rows = db.execute(
        text("SELECT rfq_id FROM workspace_rfqs WHERE workspace_key = :wk"),
        {"wk": workspace_key},
    ).all()
    result: list[uuid.UUID] = []
    for (rid,) in rows:
        try:
            result.append(uuid.UUID(str(rid)))
        except ValueError:
            continue
    return result


def record_session_activity(db: Session, now: Optional[datetime] = None) -> datetime:
    """Record the latest active browser heartbeat timestamp in the database."""
    ts = now or _utc_now()
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    _ensure_guard_table(db)

    existing = db.execute(
        text("SELECT id FROM session_guard_state WHERE id = 1")
    ).first()
    if existing:
        db.execute(
            text("UPDATE session_guard_state SET last_active_at = :ts WHERE id = 1"),
            {"ts": ts.isoformat()},
        )
    else:
        db.execute(
            text("INSERT INTO session_guard_state (id, last_active_at) VALUES (1, :ts)"),
            {"ts": ts.isoformat()},
        )
    db.commit()
    return ts


def is_session_recently_active(
    db: Session,
    now: Optional[datetime] = None,
    max_idle_seconds: int = 420,
) -> bool:
    """Return True if a browser session sent a heartbeat within max_idle_seconds."""
    ts = now or _utc_now()
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    try:
        _ensure_guard_table(db)
        row = db.execute(
            text("SELECT last_active_at FROM session_guard_state WHERE id = 1")
        ).first()
        if not row or not row[0]:
            return False
        last_active = datetime.fromisoformat(row[0])
        if last_active.tzinfo is None:
            last_active = last_active.replace(tzinfo=timezone.utc)
        return (ts - last_active).total_seconds() <= max_idle_seconds
    except Exception:
        return False


def ensure_default_suppliers(db: Session, now: Optional[datetime] = None) -> list[Supplier]:
    """Ensure the 5 standard freight carriers exist in the database in a single round-trip."""
    ts = now or _utc_now()
    existing_rows = db.query(Supplier).filter(Supplier.name.in_(DEMO_CARRIERS)).all()
    by_name = {s.name: s for s in existing_rows}

    new_suppliers: list[Supplier] = []
    ordered: list[Supplier] = []
    for name in DEMO_CARRIERS:
        if name in by_name:
            ordered.append(by_name[name])
        else:
            s = Supplier(id=uuid.uuid4(), name=name, created_at=ts)
            new_suppliers.append(s)
            ordered.append(s)

    if new_suppliers:
        db.add_all(new_suppliers)
        db.commit()
    return ordered


def clear_demo_data(db: Session) -> int:
    """Remove pre-packaged demo RFQs and ensure default carriers exist."""
    demo_rfqs = db.query(RFQ).filter(RFQ.reference_id.in_(DEMO_REFERENCE_IDS)).all()
    if not demo_rfqs:
        ensure_default_suppliers(db)
        return 0

    rfq_ids = [r.id for r in demo_rfqs]
    ensure_workspace_table(db)
    for rid in rfq_ids:
        db.execute(text("DELETE FROM workspace_rfqs WHERE rfq_id = :rid"), {"rid": str(rid)})

    db.query(AuctionEvent).filter(AuctionEvent.rfq_id.in_(rfq_ids)).delete(synchronize_session=False)
    db.query(Bid).filter(Bid.rfq_id.in_(rfq_ids)).delete(synchronize_session=False)
    db.query(RFQSupplier).filter(RFQSupplier.rfq_id.in_(rfq_ids)).delete(synchronize_session=False)
    db.query(BritishAuctionConfig).filter(BritishAuctionConfig.rfq_id.in_(rfq_ids)).delete(synchronize_session=False)
    db.query(RFQ).filter(RFQ.id.in_(rfq_ids)).delete(synchronize_session=False)
    db.commit()

    ensure_default_suppliers(db)
    return len(rfq_ids)


def _build_bid(
    rfq_id: uuid.UUID,
    supplier: Supplier,
    freight: Decimal,
    origin: Decimal,
    dest: Decimal,
    transit: int,
    submitted_at: datetime,
) -> Bid:
    return Bid(
        id=uuid.uuid4(),
        rfq_id=rfq_id,
        supplier_id=supplier.id,
        carrier_name=supplier.name,
        freight_charges=freight,
        origin_charges=origin,
        destination_charges=dest,
        total_price=freight + origin + dest,
        transit_time_days=transit,
        quote_validity_days=14,
        submitted_at=submitted_at,
        idempotency_key=f"demo-{uuid.uuid4()}",
    )


def seed_demo_data(db: Session) -> dict:
    """
    Seed the 5 realistic demonstration RFQs across all lifecycle states
    (SCHEDULED, ACTIVE, LIVE/TRIGGER_WINDOW, CLOSED, FORCE_CLOSED) in a single batched commit.
    If already seeded and live demo auction still has > 60s remaining, reuses existing rows immediately.
    """
    now = _utc_now()
    ensure_workspace_table(db)

    existing_demo = db.query(RFQ).filter(RFQ.reference_id.in_(DEMO_REFERENCE_IDS)).all()
    if len(existing_demo) == len(DEMO_REFERENCE_IDS):
        live_rfq = next((r for r in existing_demo if r.reference_id == "RFQ-2026-LIVE"), None)
        live_close = live_rfq.current_close_time if live_rfq else None
        if live_close and live_close.tzinfo is None:
            live_close = live_close.replace(tzinfo=timezone.utc)
        if live_close and live_close > now + timedelta(seconds=60):
            for r in existing_demo:
                assign_rfq_workspace(db, r.id, "demo")
            suppliers = ensure_default_suppliers(db, now=now)
            return {"seeded_rfqs": len(existing_demo), "seeded_carriers": len(suppliers)}

    clear_demo_data(db)
    suppliers = ensure_default_suppliers(db, now=now)

    objects: list[object] = []
    demo_rfq_ids: list[uuid.UUID] = []

    # 1. SCHEDULED (Opens in 30 minutes)
    rfq_sched_id = uuid.uuid4()
    demo_rfq_ids.append(rfq_sched_id)
    objects.append(
        RFQ(
            id=rfq_sched_id,
            reference_id="RFQ-2026-SCHED",
            name="Nhava Sheva to Frankfurt Air Freight",
            currency="EUR",
            pickup_date=now.date() + timedelta(days=7),
            bid_start_time=now + timedelta(minutes=30),
            original_close_time=now + timedelta(minutes=90),
            current_close_time=now + timedelta(minutes=90),
            forced_close_time=now + timedelta(minutes=150),
            auction_type=AuctionType.BRITISH,
            status=AuctionStatus.SCHEDULED,
            created_at=now - timedelta(hours=2),
        )
    )
    objects.append(
        BritishAuctionConfig(
            rfq_id=rfq_sched_id,
            trigger_window_minutes=10,
            extension_minutes=10,
            extension_trigger=ExtensionTrigger.L1_CHANGE_IN_LAST_X,
        )
    )
    for s in suppliers[:4]:
        objects.append(RFQSupplier(rfq_id=rfq_sched_id, supplier_id=s.id))
    objects.append(
        AuctionEvent(
            id=uuid.uuid4(),
            rfq_id=rfq_sched_id,
            event_type=AuctionEventType.AUCTION_CREATED,
            occurred_at=now - timedelta(hours=2),
            created_at=now - timedelta(hours=2),
            payload={"auction_type": "BRITISH", "reference_id": "RFQ-2026-SCHED"},
        )
    )

    # 2. ACTIVE (45 minutes remaining)
    rfq_active_id = uuid.uuid4()
    demo_rfq_ids.append(rfq_active_id)
    objects.append(
        RFQ(
            id=rfq_active_id,
            reference_id="RFQ-2026-ACTIVE",
            name="Delhi to Singapore FCL Sea Freight",
            currency="USD",
            pickup_date=now.date() + timedelta(days=5),
            bid_start_time=now - timedelta(minutes=30),
            original_close_time=now + timedelta(minutes=45),
            current_close_time=now + timedelta(minutes=45),
            forced_close_time=now + timedelta(minutes=105),
            auction_type=AuctionType.BRITISH,
            status=AuctionStatus.ACTIVE,
            created_at=now - timedelta(hours=1),
        )
    )
    objects.append(
        BritishAuctionConfig(
            rfq_id=rfq_active_id,
            trigger_window_minutes=5,
            extension_minutes=5,
            extension_trigger=ExtensionTrigger.L1_CHANGE_IN_LAST_X,
        )
    )
    for s in suppliers:
        objects.append(RFQSupplier(rfq_id=rfq_active_id, supplier_id=s.id))
    objects.append(
        AuctionEvent(
            id=uuid.uuid4(),
            rfq_id=rfq_active_id,
            event_type=AuctionEventType.AUCTION_CREATED,
            occurred_at=now - timedelta(hours=1),
            created_at=now - timedelta(hours=1),
            payload={"auction_type": "BRITISH"},
        )
    )
    objects.append(
        AuctionEvent(
            id=uuid.uuid4(),
            rfq_id=rfq_active_id,
            event_type=AuctionEventType.AUCTION_STARTED,
            occurred_at=now - timedelta(minutes=30),
            created_at=now - timedelta(minutes=30),
            payload={},
        )
    )
    for sup, f, o, d, t, r, dt in [
        (suppliers[0], Decimal("2800.00"), Decimal("200.00"), Decimal("200.00"), 12, 1, now - timedelta(minutes=25)),
        (suppliers[1], Decimal("2700.00"), Decimal("150.00"), Decimal("150.00"), 10, 1, now - timedelta(minutes=18)),
        (suppliers[2], Decimal("2550.00"), Decimal("120.00"), Decimal("130.00"), 11, 1, now - timedelta(minutes=10)),
    ]:
        b = _build_bid(rfq_active_id, sup, f, o, d, t, dt)
        objects.append(b)
        objects.append(
            AuctionEvent(
                id=uuid.uuid4(),
                rfq_id=rfq_active_id,
                event_type=AuctionEventType.BID_PLACED,
                occurred_at=dt,
                created_at=dt,
                payload={"bid_id": str(b.id), "supplier_name": sup.name, "total_price": str(b.total_price), "rank": r},
            )
        )

    # 3. LIVE / TRIGGER WINDOW (3 minutes remaining)
    rfq_live_id = uuid.uuid4()
    demo_rfq_ids.append(rfq_live_id)
    objects.append(
        RFQ(
            id=rfq_live_id,
            reference_id="RFQ-2026-LIVE",
            name="Mumbai to Rotterdam Refrigerated Container",
            currency="USD",
            pickup_date=now.date() + timedelta(days=3),
            bid_start_time=now - timedelta(minutes=57),
            original_close_time=now + timedelta(minutes=3),
            current_close_time=now + timedelta(minutes=3),
            forced_close_time=now + timedelta(minutes=33),
            auction_type=AuctionType.BRITISH,
            status=AuctionStatus.ACTIVE,
            created_at=now - timedelta(hours=2),
        )
    )
    objects.append(
        BritishAuctionConfig(
            rfq_id=rfq_live_id,
            trigger_window_minutes=10,
            extension_minutes=5,
            extension_trigger=ExtensionTrigger.L1_CHANGE_IN_LAST_X,
        )
    )
    for s in suppliers:
        objects.append(RFQSupplier(rfq_id=rfq_live_id, supplier_id=s.id))
    objects.append(
        AuctionEvent(
            id=uuid.uuid4(),
            rfq_id=rfq_live_id,
            event_type=AuctionEventType.AUCTION_CREATED,
            occurred_at=now - timedelta(hours=2),
            created_at=now - timedelta(hours=2),
            payload={"auction_type": "BRITISH"},
        )
    )
    objects.append(
        AuctionEvent(
            id=uuid.uuid4(),
            rfq_id=rfq_live_id,
            event_type=AuctionEventType.AUCTION_STARTED,
            occurred_at=now - timedelta(minutes=57),
            created_at=now - timedelta(minutes=57),
            payload={},
        )
    )
    for sup, f, o, d, t, r, dt in [
        (suppliers[0], Decimal("4200.00"), Decimal("250.00"), Decimal("250.00"), 18, 1, now - timedelta(minutes=45)),
        (suppliers[1], Decimal("4050.00"), Decimal("200.00"), Decimal("250.00"), 16, 1, now - timedelta(minutes=30)),
        (suppliers[3], Decimal("3900.00"), Decimal("200.00"), Decimal("200.00"), 17, 1, now - timedelta(minutes=15)),
    ]:
        b = _build_bid(rfq_live_id, sup, f, o, d, t, dt)
        objects.append(b)
        objects.append(
            AuctionEvent(
                id=uuid.uuid4(),
                rfq_id=rfq_live_id,
                event_type=AuctionEventType.BID_PLACED,
                occurred_at=dt,
                created_at=dt,
                payload={"bid_id": str(b.id), "supplier_name": sup.name, "total_price": str(b.total_price), "rank": r},
            )
        )

    # 4. CLOSED
    rfq_closed_id = uuid.uuid4()
    demo_rfq_ids.append(rfq_closed_id)
    objects.append(
        RFQ(
            id=rfq_closed_id,
            reference_id="RFQ-2026-CLOSED",
            name="Chennai to Tokyo Express Air Cargo",
            currency="INR",
            pickup_date=now.date() + timedelta(days=2),
            bid_start_time=now - timedelta(hours=4),
            original_close_time=now - timedelta(hours=2, minutes=10),
            current_close_time=now - timedelta(hours=2),
            forced_close_time=now - timedelta(hours=1),
            auction_type=AuctionType.BRITISH,
            status=AuctionStatus.CLOSED,
            created_at=now - timedelta(hours=5),
        )
    )
    objects.append(
        BritishAuctionConfig(
            rfq_id=rfq_closed_id,
            trigger_window_minutes=10,
            extension_minutes=10,
            extension_trigger=ExtensionTrigger.L1_CHANGE_IN_LAST_X,
        )
    )
    for s in suppliers[:3]:
        objects.append(RFQSupplier(rfq_id=rfq_closed_id, supplier_id=s.id))
    b_win = _build_bid(
        rfq_closed_id,
        suppliers[2],
        Decimal("182000.00"),
        Decimal("8000.00"),
        Decimal("9000.00"),
        3,
        now - timedelta(hours=2, minutes=15),
    )
    objects.append(b_win)
    objects.append(
        AuctionEvent(
            id=uuid.uuid4(),
            rfq_id=rfq_closed_id,
            event_type=AuctionEventType.AUCTION_CLOSED,
            occurred_at=now - timedelta(hours=2),
            created_at=now - timedelta(hours=2),
            payload={"winning_bid_id": str(b_win.id), "winning_supplier": suppliers[2].name},
        )
    )

    # 5. FORCE_CLOSED
    rfq_forced_id = uuid.uuid4()
    demo_rfq_ids.append(rfq_forced_id)
    objects.append(
        RFQ(
            id=rfq_forced_id,
            reference_id="RFQ-2026-FORCE-CLOSED",
            name="Bangalore to London Electronics Charter",
            currency="USD",
            pickup_date=now.date() + timedelta(days=1),
            bid_start_time=now - timedelta(hours=3),
            original_close_time=now - timedelta(hours=2),
            current_close_time=now - timedelta(hours=1),
            forced_close_time=now - timedelta(hours=1),
            auction_type=AuctionType.BRITISH,
            status=AuctionStatus.FORCE_CLOSED,
            created_at=now - timedelta(hours=4),
        )
    )
    objects.append(
        BritishAuctionConfig(
            rfq_id=rfq_forced_id,
            trigger_window_minutes=10,
            extension_minutes=15,
            extension_trigger=ExtensionTrigger.BID_IN_LAST_X,
        )
    )
    for s in suppliers[:4]:
        objects.append(RFQSupplier(rfq_id=rfq_forced_id, supplier_id=s.id))
    b_forced = _build_bid(
        rfq_forced_id,
        suppliers[1],
        Decimal("11800.00"),
        Decimal("450.00"),
        Decimal("450.00"),
        2,
        now - timedelta(hours=1, minutes=5),
    )
    objects.append(b_forced)
    objects.append(
        AuctionEvent(
            id=uuid.uuid4(),
            rfq_id=rfq_forced_id,
            event_type=AuctionEventType.AUCTION_FORCE_CLOSED,
            occurred_at=now - timedelta(hours=1),
            created_at=now - timedelta(hours=1),
            payload={"winning_bid_id": str(b_forced.id), "winning_supplier": suppliers[1].name},
        )
    )

    db.add_all(objects)
    for rid in demo_rfq_ids:
        db.execute(
            text("INSERT INTO workspace_rfqs (rfq_id, workspace_key) VALUES (:rid, 'demo')"),
            {"rid": str(rid)},
        )
    db.commit()
    return {"seeded_rfqs": 5, "seeded_carriers": len(suppliers)}
