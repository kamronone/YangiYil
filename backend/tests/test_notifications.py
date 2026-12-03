import httpx
from backend.notifications import allowed,message,Preferences
from backend.notification_worker import deliver,run_once

def test_opt_in():
    assert not Preferences().enabled
    assert not allowed({"enabled":False,"santa":True},"gift")
    assert allowed({"enabled":True,"santa":True},"gift")

def test_templates():
    for lang in ("ru","uz","en"):
        for kind in ("santa","gift","capsule","advent"):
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
