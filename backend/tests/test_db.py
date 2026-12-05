import pytest
from backend import db
from fastapi import HTTPException

def test_environment_isolation(monkeypatch):
    monkeypatch.setenv("DATABASE_URL","production")
    monkeypatch.delenv("YANGIYIL_PREVIEW_DATABASE_URL",raising=False)
    monkeypatch.setenv("VERCEL_ENV","preview")
    assert db.database_url() is None
    monkeypatch.setenv("YANGIYIL_PREVIEW_DATABASE_URL","isolated")
    assert db.database_url()=="isolated"
    monkeypatch.setenv("VERCEL_ENV","production")
    assert db.database_url()=="production"
    monkeypatch.setenv("VERCEL_ENV","unexpected")
    assert db.database_url() is None

def test_transaction_cleanup(monkeypatch):
    calls=[]
    class Conn:
        def commit(self):calls.append("commit")
        def rollback(self):calls.append("rollback")
    conn=Conn()
    class Pool:
        def getconn(self):calls.append("get");return conn
        def putconn(self,c):assert c is conn;calls.append("put")
    monkeypatch.setattr(db,"database_url",lambda:"test")
    monkeypatch.setattr(db,"get_pool",lambda url:Pool())
    with db.sync_connection() as c:assert c is conn
    assert calls==["get","commit","put"]
    calls.clear()
    with pytest.raises(ValueError):
        with db.sync_connection():raise ValueError("test")
    assert calls==["get","rollback","put"]

def test_pool_timeout_is_safe(monkeypatch):
    from psycopg_pool import PoolTimeout
    class Pool:
        def getconn(self):raise PoolTimeout("private connection information")
    monkeypatch.setattr(db,"database_url",lambda:"test")
    monkeypatch.setattr(db,"get_pool",lambda url:Pool())
    with pytest.raises(HTTPException) as err:
        with db.sync_connection():pass
    assert err.value.status_code==503 and err.value.detail=="Database unavailable"

def test_async_dependency_returns_connection(monkeypatch):
    import anyio
    from contextlib import contextmanager
    events=[]
    @contextmanager
    def fake():
        events.append("get")
        try:yield "connection"
        finally:events.append("put")
    monkeypatch.setattr(db,"sync_connection",fake)
    async def run():
        gen=db.connection()
        assert await anext(gen)=="connection"
        await gen.aclose()
    anyio.run(run)
    assert events==["get","put"]
