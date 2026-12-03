import pytest
from fastapi import HTTPException
from backend.passkeys import config

def test_origin_required(monkeypatch):
    monkeypatch.delenv("WEBAUTHN_ORIGIN",raising=False)
    monkeypatch.delenv("WEBAUTHN_RP_ID",raising=False)
    with pytest.raises(HTTPException): config()

def test_origin_mismatch(monkeypatch):
    monkeypatch.setenv("WEBAUTHN_ORIGIN","https://other.example")
    monkeypatch.setenv("WEBAUTHN_RP_ID","example.com")
    with pytest.raises(HTTPException): config()

def test_origin_valid(monkeypatch):
    monkeypatch.setenv("WEBAUTHN_ORIGIN","https://app.example")
    monkeypatch.setenv("WEBAUTHN_RP_ID","app.example")
    assert config()==("app.example","https://app.example")
