import hashlib
import hmac
import json
from urllib.parse import urlencode
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from backend.auth import verify_telegram,digest
from backend.main import app

def payload():
    fields={"auth_date":"1000","user":json.dumps({"id":123,"first_name":"Test"})}
    key=hmac.new(b"WebAppData",b"test-token",hashlib.sha256).digest()
    fields["hash"]=hmac.new(key,"\n".join(f"{k}={v}" for k,v in sorted(fields.items())).encode(),hashlib.sha256).hexdigest()
    return urlencode(fields)

def test_valid():
    assert verify_telegram(payload(),"test-token",1001)["id"]==123

def test_tampered():
    with pytest.raises(HTTPException):
        verify_telegram(payload().replace("Test","Other"),"test-token",1001)

def test_expired():
    with pytest.raises(HTTPException):
        verify_telegram(payload(),"test-token",1301)

def test_digest():
    assert len(digest("example"))==64

def test_private_routes(monkeypatch):
    monkeypatch.delenv("DATABASE_URL",raising=False)
    response=TestClient(app).get("/api/capsules")
    assert response.status_code in (401,503)
