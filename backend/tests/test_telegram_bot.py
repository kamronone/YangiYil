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

@pytest.mark.parametrize("command,page",[("archa","tree"),("dostlar","friends"),("santa","santa"),("advent","advent"),("kapsula","capsule"),("oyinlar","games")])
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
