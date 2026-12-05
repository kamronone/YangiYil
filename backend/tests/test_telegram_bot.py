from backend.telegram_bot import tree_id,invitation,start_reply,config
from fastapi import HTTPException
import pytest
ID="12345678-1234-1234-1234-123456789abc"
def test_invite_validation():
    assert str(tree_id("friends_"+ID))==ID
    assert tree_id("friends_bad") is None
    assert tree_id("https://example.org")==None
def test_inline_result_exposes_only_public_details():
    item=invitation("YangiYilTestBot","https://example.org",tree_id("friends_"+ID),"<Name>","en")
    assert item["type"]=="article"
    assert item["reply_markup"]["inline_keyboard"][0][0]["url"]=="https://t.me/YangiYilTestBot?startapp=friends_"+ID
    assert "<Name>" in item["input_message_content"]["message_text"]
    assert "parse_mode" not in item["input_message_content"]
def test_start_private_only():
    m={"chat":{"type":"private","id":1},"text":"/start friends_"+ID,"from":{"language_code":"ru"}}
    assert start_reply(m,"YangiYilTestBot")["method"]=="sendMessage"
    m["chat"]["type"]="group"
    assert start_reply(m,"YangiYilTestBot") is None
def test_disabled_by_default(monkeypatch):
    monkeypatch.delenv("TELEGRAM_WEBHOOK_ENABLED",raising=False)
    with pytest.raises(HTTPException) as e: config()
    assert e.value.status_code==503

@pytest.mark.parametrize("command,page",[("archa","tree"),("dostlar","friends"),("santa","santa"),("advent","advent"),("kapsula","capsule"),("oyinlar","games"),("tabrik","cards"),("card","cards"),("bashorat","predictions")])
def test_section_commands(command,page):
    reply=start_reply({"chat":{"type":"private","id":1},"text":"/"+command,"from":{"language_code":"en"}},"YangiYilTestBot")
    assert reply["reply_markup"]["inline_keyboard"][0][0]["url"]=="https://t.me/YangiYilTestBot?startapp=page_"+page

def test_help_and_unknown_commands():
    m={"chat":{"type":"private","id":1},"text":"/help","from":{"language_code":"uz"}}
    assert "/archa" in start_reply(m,"YangiYilTestBot")["text"]
    m["text"]="/archa@OtherBot"
    assert start_reply(m,"YangiYilTestBot") is None
    m["text"]="/unknown"
    assert start_reply(m,"YangiYilTestBot") is None

@pytest.mark.parametrize("bad_chat",[None,[],42,"private",{"type":"private","id":-1}])
def test_malformed_chat_is_ignored(bad_chat):
    assert start_reply({"chat":bad_chat,"text":"/start"},"YangiYilTestBot") is None

@pytest.mark.parametrize("bad_user",[None,[],42,"uz"])
def test_malformed_sender_uses_default_language(bad_user):
    reply=start_reply({"chat":{"type":"private","id":1},"text":"/start","from":bad_user},"YangiYilTestBot")
    assert reply["method"]=="sendMessage"
    assert "Doʻstlaringiz" in reply["text"]

def test_bad_origin_fails_closed(monkeypatch):
    monkeypatch.setenv("TELEGRAM_WEBHOOK_ENABLED","true")
    monkeypatch.setenv("TELEGRAM_WEBHOOK_SECRET","x"*32)
    monkeypatch.setenv("TELEGRAM_BOT_USERNAME","YangiYilTestBot")
    for origin in ("https://[broken","https://example.org:invalid","https://example.org:123"):
        monkeypatch.setenv("YANGIYIL_PUBLIC_ORIGIN",origin)
        with pytest.raises(HTTPException) as err:
            config()
        assert err.value.status_code==503

@pytest.mark.parametrize("lang",["uz","ru","en"])
def test_start_quick_buttons(lang):
    m={"chat":{"type":"private","id":1},"text":"/start","from":{"language_code":lang}}
    rows=start_reply(m,"YangiYilTestBot")["reply_markup"]["inline_keyboard"]
    assert [len(row) for row in rows]==[1,2,2,1]
    assert [b["url"].split("page_")[-1] for row in rows[1:] for b in row]==["tree","friends","santa","advent","cards"]
    m["text"]="/start friends_"+ID
    assert len(start_reply(m,"YangiYilTestBot")["reply_markup"]["inline_keyboard"])==1
