from fastapi.testclient import TestClient
from backend.main import app
import backend.cron as cron

def test_cron_is_authenticated_and_preview_never_sends(monkeypatch):
    monkeypatch.setenv("CRON_SECRET","a"*40)
    monkeypatch.setenv("VERCEL_ENV","preview")
    monkeypatch.setenv("NOTIFICATIONS_ENABLED","true")
    monkeypatch.setattr(cron,"run_once",lambda **kw: (_ for _ in ()).throw(AssertionError("must not send")))
    c=TestClient(app)
    assert c.get("/api/internal/notifications").status_code==401
    assert c.get("/api/internal/notifications",headers={"Authorization":"Bearer wrong"}).status_code==401
    r=c.get("/api/internal/notifications",headers={"Authorization":"Bearer "+"a"*40})
    assert r.status_code==200
    assert r.json()["mode"]=="preview_blocked"

def test_production_requires_explicit_enable(monkeypatch):
    monkeypatch.setenv("CRON_SECRET","a"*40)
    monkeypatch.setenv("VERCEL_ENV","production")
    monkeypatch.setenv("NOTIFICATIONS_ENABLED","false")
    c=TestClient(app)
    headers={"Authorization":"Bearer "+"a"*40}
    assert c.get("/api/internal/notifications",headers=headers).json()["enabled"] is False
    monkeypatch.setenv("NOTIFICATIONS_ENABLED","true")
    monkeypatch.setattr(cron,"run_once",lambda **kw:{"enabled":True,"processed":2})
    assert c.get("/api/internal/notifications",headers=headers).json()["processed"]==2
