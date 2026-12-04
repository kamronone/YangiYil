import httpx
from backend.notifications import allowed,message,Preferences
from backend.notification_worker import deliver,run_once

def test_opt_in():
    assert not Preferences().enabled
    assert not allowed({"enabled":False,"santa":True},"gift")
    assert allowed({"enabled":True,"santa":True},"gift")

def test_templates():
    for lang in ("ru","uz","en"):
        for kind in ("santa","gift","capsule","advent","friends"):
            assert message(lang,kind)

def test_disabled(monkeypatch):
    monkeypatch.delenv("NOTIFICATIONS_ENABLED",raising=False)
    assert run_once()=={"enabled":False,"processed":0}

def test_delivery_mock():
    def handler(request):
        assert request.method=="POST"
        return httpx.Response(200,json={"ok":True})
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        assert deliver(client,"test-token",123,"test")=="sent"

def test_ambiguous_delivery():
    with httpx.Client(transport=httpx.MockTransport(lambda req:httpx.Response(503))) as client:
        assert deliver(client,"test-token",123,"test")=="uncertain"

def test_friends_notification_requires_separate_opt_in():
    assert not Preferences().friends
    assert not allowed({"enabled":True},"friends")
    assert not allowed({"enabled":False,"friends":True},"friends")
    assert allowed({"enabled":True,"friends":True},"friends")

def test_friends_enqueue_is_deduplicated_and_recent():
    from backend.notification_worker import ENQUEUE
    sql=next(s for s in ENQUEUE if "'friends'" in s)
    assert "ON CONFLICT DO NOTHING" in sql
    assert "p.enabled AND p.friends" in sql
    assert "r.created_at>=p.updated_at" in sql
    assert "24 hours" in sql
