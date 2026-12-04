from backend.auth import public_config
def test_public_config_never_returns_secret(monkeypatch):
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN","private-token")
    monkeypatch.setenv("TELEGRAM_BOT_USERNAME","@YangiYilTestBot")
    assert public_config()=={"bot_username":"YangiYilTestBot"}
def test_public_config_rejects_invalid_name(monkeypatch):
    monkeypatch.setenv("TELEGRAM_BOT_USERNAME","https://example.org")
    assert public_config()=={"bot_username":""}
