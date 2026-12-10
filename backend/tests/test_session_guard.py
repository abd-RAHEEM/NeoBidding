from app.api.v1.routes.rfqs import list_rfqs
from app.api.v1.routes.session import (
    SessionModeRequest,
    get_session_status,
    select_session_mode,
    session_end,
    session_heartbeat,
)
from app.models.entities import RFQ, Supplier
from app.services.clock import SystemClock
from app.services.demo_service import (
    DEMO_REFERENCE_IDS,
    get_workspace_rfq_ids,
    is_session_recently_active,
)


def test_session_mode_demo_and_own_isolation(test_db):
    clock = SystemClock()

    # 1. Select 'demo' -> seeds 5 demo RFQs and returns workspace_id='demo'
    res_demo = select_session_mode(SessionModeRequest(mode="demo"), db=test_db)
    assert res_demo["mode"] == "demo"
    assert res_demo["workspace_id"] == "demo"
    assert res_demo["seeded"] is True
    assert res_demo["seeded_rfqs"] == 5

    rfq_count = test_db.query(RFQ).filter(RFQ.reference_id.in_(DEMO_REFERENCE_IDS)).count()
    assert rfq_count == 5
    assert len(get_workspace_rfq_ids(test_db, "demo")) == 5
    assert test_db.query(Supplier).count() >= 5
    assert is_session_recently_active(test_db) is True

    demo_list = list_rfqs(status=None, q=None, page=1, page_size=20, x_workspace_id="demo", db=test_db, clock=clock)
    assert demo_list.total == 5

    # 2. Select 'own' -> returns an isolated own-* workspace_id with 0 RFQs, while keeping demo intact
    res_own = select_session_mode(SessionModeRequest(mode="own"), db=test_db)
    assert res_own["mode"] == "own"
    assert res_own["seeded"] is False
    own_ws = res_own["workspace_id"]
    assert own_ws.startswith("own-")

    own_list = list_rfqs(status=None, q=None, page=1, page_size=20, x_workspace_id=own_ws, db=test_db, clock=clock)
    assert own_list.total == 0

    # Demo workspace is still intact for other tabs/users
    demo_list_after = list_rfqs(status=None, q=None, page=1, page_size=20, x_workspace_id="demo", db=test_db, clock=clock)
    assert demo_list_after.total == 5

    # 3. Status, heartbeat & end
    status = get_session_status(db=test_db)
    assert status["session_duration_seconds"] == 300
    assert status["grace_duration_seconds"] == 60
    assert status["active_recently"] is True

    hb = session_heartbeat(db=test_db)
    assert hb["status"] == "active"

    ended = session_end()
    assert ended["status"] == "ended"
