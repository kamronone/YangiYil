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

def test_invalid_bearer_is_rejected_before_database(monkeypatch):
    monkeypatch.delenv("DATABASE_URL",raising=False)
    monkeypatch.delenv("YANGIYIL_PREVIEW_DATABASE_URL",raising=False)
    client=TestClient(app)
    assert client.get("/api/capsules").status_code==401
    assert client.get("/api/capsules",headers={"Authorization":"Bearer invalid"}).status_code==401

def test_signature_must_be_hex():
    from urllib.parse import parse_qsl
    fields=dict(parse_qsl(payload()))
    fields["hash"]="é"*64
    with pytest.raises(HTTPException) as err:
        verify_telegram(urlencode(fields),"test-token",1001)
    assert err.value.status_code==401

@pytest.mark.parametrize("value,expected",[("example_123","example_123"),("Name","Name"),(None,None),("@example",None),("a"*33,None),("bad name",None),("<script>",None)])
def test_verified_username_normalization(value,expected):
    from backend.auth import safe_telegram_username
    assert safe_telegram_username(value)==expected
