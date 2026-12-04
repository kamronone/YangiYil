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

def test_preview_worker_does_not_open_database_or_send(monkeypatch):
    monkeypatch.setenv("NOTIFICATIONS_ENABLED","true")
    monkeypatch.setenv("VERCEL_ENV","preview")
    import backend.notification_worker as worker
    def forbidden():
        raise AssertionError("Preview worker must not access database")
    monkeypatch.setattr(worker,"connection",forbidden)
    assert run_once()=={"enabled":True,"processed":0,"mode":"test_only"}

def test_delivery_modes(monkeypatch):
    from backend.notifications import delivery_mode
    monkeypatch.setenv("NOTIFICATIONS_ENABLED","true")
    monkeypatch.delenv("TELEGRAM_BOT_TOKEN",raising=False)
    assert delivery_mode()=="disabled"
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN","mock")
    monkeypatch.setenv("VERCEL_ENV","preview")
    assert delivery_mode()=="test"
    monkeypatch.setenv("VERCEL_ENV","production")
    monkeypatch.delenv("CRON_SECRET",raising=False)
    assert delivery_mode()=="disabled"
    monkeypatch.setenv("CRON_SECRET","x"*64)
    assert delivery_mode()=="worker"
    monkeypatch.setenv("VERCEL_ENV","development")
    assert delivery_mode()=="disabled"

def test_cron_auth_and_environment(monkeypatch):
    import pytest
    from fastapi import HTTPException
    from starlette.requests import Request
    from backend import cron
    monkeypatch.setenv("CRON_SECRET","x"*64)
    monkeypatch.setenv("NOTIFICATIONS_ENABLED","true")
    monkeypatch.setenv("VERCEL_ENV","production")
    calls=[]
    monkeypatch.setattr(cron,"run_once",lambda **kw:calls.append(kw) or {"enabled":True,"processed":1})
    for auth in ("","Bearer wrong"):
        with pytest.raises(HTTPException) as e:
            cron.notifications_cron(Request({"type":"http","headers":[(b"authorization",auth.encode())]}))
        assert e.value.status_code==401
    assert not calls
    request=Request({"type":"http","headers":[(b"authorization",b"Bearer "+b"x"*64)]})
    monkeypatch.setenv("VERCEL_ENV","preview")
    assert cron.notifications_cron(request)["processed"]==0
    monkeypatch.setenv("VERCEL_ENV","production")
    monkeypatch.setenv("NOTIFICATIONS_ENABLED","false")
    assert cron.notifications_cron(request)["processed"]==0
    assert not calls
    monkeypatch.setenv("NOTIFICATIONS_ENABLED","true")
    assert cron.notifications_cron(request)["processed"]==1 and len(calls)==1

def test_production_delivery_test_requires_saved_consent(monkeypatch):
    import pytest
    from fastapi import HTTPException
    from backend import notifications as n, notification_worker as w
    monkeypatch.setattr(n,"delivery_mode",lambda:"worker")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN","synthetic")
    class Conn:
        def __init__(self,enabled): self.enabled=enabled
        def execute(self,sql,params):
            assert "WHERE p.user_id=%s" in sql and params==("owner",)
            return self
        def fetchone(self): return {"enabled":self.enabled,"lang":"ru","telegram_id":123}
    calls=[]
    monkeypatch.setattr(n,"reserve_auth",lambda *args:None)
    monkeypatch.setattr(w,"deliver",lambda client,token,chat_id,text:calls.append((chat_id,text)) or "sent")
    with pytest.raises(HTTPException) as e:
        n.test_notification("owner",Conn(False))
    assert e.value.status_code==403 and not calls
    assert n.test_notification("owner",Conn(True))=={"status":"sent"}
    assert calls==[(123,n.TEST_MESSAGES["ru"])]

def test_development_worker_cannot_send(monkeypatch):
    from backend import notification_worker as w
    monkeypatch.setenv("NOTIFICATIONS_ENABLED","true")
    monkeypatch.setenv("VERCEL_ENV","development")
    def forbidden(): raise AssertionError("No database outside production")
    monkeypatch.setattr(w,"connection",forbidden)
    assert w.run_once()["processed"]==0
