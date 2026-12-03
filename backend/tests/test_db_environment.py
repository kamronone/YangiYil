from backend.db import database_url
def test_preview_never_falls_back_to_main(monkeypatch):
    monkeypatch.setenv("VERCEL_ENV","preview")
    monkeypatch.setenv("DATABASE_URL","main")
    monkeypatch.delenv("YANGIYIL_PREVIEW_DATABASE_URL",raising=False)
    assert database_url() is None
    monkeypatch.setenv("YANGIYIL_PREVIEW_DATABASE_URL","preview")
    assert database_url()=="preview"
def test_production_ignores_preview(monkeypatch):
    monkeypatch.setenv("VERCEL_ENV","production")
    monkeypatch.setenv("DATABASE_URL","main")
    monkeypatch.setenv("YANGIYIL_PREVIEW_DATABASE_URL","preview")
    assert database_url()=="main"
