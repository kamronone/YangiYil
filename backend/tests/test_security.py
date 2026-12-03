import pytest
from fastapi import FastAPI,HTTPException
from fastapi.testclient import TestClient
from backend.security import ApiPrivacyMiddleware,reserve_auth

def test_body_limit():
    app=FastAPI()
    app.add_middleware(ApiPrivacyMiddleware,max_body=16)
    @app.post("/api/test")
    def test_endpoint():
        return {"ok":True}
    client=TestClient(app)
    ok=client.post("/api/test",content=b"123")
    assert ok.status_code==200
    assert ok.headers["cache-control"]=="no-store"
    blocked=client.post("/api/test",content=b"x"*17)
    assert blocked.status_code==413
    assert blocked.headers["cache-control"]=="no-store"

class FakeConnection:
    def __init__(self,row): self.row=row
    def execute(self,sql,params): return self
    def fetchone(self): return self.row
    def commit(self): pass

def test_rate_limit():
    reserve_auth("test",FakeConnection({"hits":1}),2)
    with pytest.raises(HTTPException) as err:
        reserve_auth("test",FakeConnection(None),2)
    assert err.value.status_code==429
