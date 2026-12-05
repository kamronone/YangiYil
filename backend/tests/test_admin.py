import pytest
from fastapi import HTTPException
from backend.admin import admin_ids,require_admin
from uuid import UUID

class FakeConnection:
    def __init__(self,telegram_id): self.telegram_id=telegram_id
    def execute(self,sql,params): return self
    def fetchone(self): return {"telegram_id":self.telegram_id}

def test_allowlist(monkeypatch):
    monkeypatch.setenv("ADMIN_TELEGRAM_IDS","123,456")
    user=UUID(int=1)
    assert require_admin(user,FakeConnection(123))==user
    with pytest.raises(HTTPException) as err:
        require_admin(user,FakeConnection(789))
    assert err.value.status_code==403

def test_default_deny(monkeypatch):
    monkeypatch.delenv("ADMIN_TELEGRAM_IDS",raising=False)
    with pytest.raises(HTTPException):
        require_admin(UUID(int=1),FakeConnection(123))

def test_invalid_config():
    assert admin_ids("123,invalid")==set()
    assert admin_ids("123,-4")==set()
    assert admin_ids("123,456")=={123,456}

def test_admin_rate_budget_is_per_user(monkeypatch):
    from backend import admin
    calls=[]
    monkeypatch.setattr(admin,"reserve_auth",lambda scope,conn,limit:calls.append((scope,limit)))
    a,b=UUID(int=1),UUID(int=2)
    assert admin.admin_budget(a,None)==a
    assert admin.admin_budget(b,None)==b
    assert calls==[("admin:read:"+str(a),30),("admin:read:"+str(b),30)]
