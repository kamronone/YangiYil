import json
import io
import httpx
import pytest
from PIL import Image
from fastapi import HTTPException
from backend.broadcasts import MessageContent, checked_content, deliver_content
from backend.share_cards import broadcast_art

@pytest.mark.parametrize("photo,button,method",[(None,"Open","sendMessage"),("newyear","Open","sendPhoto"),("gifts",None,"sendPhoto")])
def test_media_delivery(monkeypatch,photo,button,method):
    monkeypatch.setenv("TELEGRAM_BOT_USERNAME","CIYangiYilBot")
    def handler(req):
        assert req.url.path=="/botfake-token/"+method
        data=json.loads(req.content)
        assert data["chat_id"]==123
        assert "parse_mode" not in data
        if photo:
            assert data["photo"]=="https://yangiyil-preview.vercel.app/api/share/broadcast-art/"+photo
            assert "TEST" in data["caption"]
        else:
            assert "TEST" in data["text"]
        if button:
            assert data["reply_markup"]["inline_keyboard"]==[[{"text":button,"url":"https://t.me/CIYangiYilBot?startapp"}]]
        else:
            assert "reply_markup" not in data
        return httpx.Response(200,json={"ok":True})
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        assert deliver_content(client,"fake-token",123,"CI test",photo,button,test=True)=="sent"

def test_caption_limit():
    assert checked_content(MessageContent(body="🎄"*400,photo="newyear"))[0]=="🎄"*400
    with pytest.raises(HTTPException) as err:
        checked_content(MessageContent(body="🎄"*401,photo="newyear"))
    assert err.value.status_code==422

@pytest.mark.parametrize("theme",["newyear","gifts"])
def test_public_art_jpeg(theme):
    with Image.open(io.BytesIO(broadcast_art(theme))) as im:
        assert im.format=="JPEG" and im.mode=="RGB"
        assert max(im.size)<=1200 and max(im.size)/min(im.size)<=20

def test_custom_photo_private_multipart(monkeypatch):
    import base64
    from backend.broadcasts import normalize_photo
    monkeypatch.setenv("TELEGRAM_BOT_USERNAME","CIYangiYilBot")
    picture=io.BytesIO()
    Image.new("RGB",(80,80),"green").save(picture,"JPEG",comment=b"private metadata")
    custom=normalize_photo(base64.b64encode(picture.getvalue()).decode())
    assert b"private metadata" not in custom
    with Image.open(io.BytesIO(custom)) as clean:
        assert not clean.getexif() and "comment" not in clean.info and "icc_profile" not in clean.info
    def handler(req):
        assert req.url.path=="/botfake-token/sendPhoto"
        assert req.headers["content-type"].startswith("multipart/form-data")
        assert b'filename="yangiyil.jpg"' in req.content and custom in req.content
        assert b"TEST" in req.content and b"startapp" in req.content
        return httpx.Response(200,json={"ok":True})
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        assert deliver_content(client,"fake-token",123,"CI custom",button="Open",test=True,custom=custom)=="sent"

@pytest.mark.parametrize("value",["not base64","YWJjZA=="])
def test_invalid_custom_photo(value):
    from backend.broadcasts import normalize_photo
    with pytest.raises(HTTPException) as err:
        normalize_photo(value)
    assert err.value.status_code==422

def test_rich_message_uses_structured_blocks(monkeypatch):
    monkeypatch.setenv("TELEGRAM_BOT_USERNAME","CIYangiYilBot")
    def handler(req):
        assert req.url.path=="/botfake-token/sendRichMessage"
        payload=json.loads(req.content)
        blocks=payload["rich_message"]["blocks"]
        assert blocks[0]["type"]=="heading"
        assert blocks[1]["type"]=="photo"
        assert blocks[2]["text"]=="<literal>"
        assert blocks[-2]["buttons"][0]["style"]=="success"
        assert blocks[-1]["text"]["url"]=="https://t.me/CIYangiYilBot?startapp"
        return httpx.Response(200,json={"ok":True})
    with httpx.Client(transport=httpx.MockTransport(handler)) as c:
        assert deliver_content(c,"fake-token",123,"<literal>","newyear","Open",rich=True,button_style="success")=="sent"

def test_rich_multipart(monkeypatch):
    monkeypatch.setenv("TELEGRAM_BOT_USERNAME","CIYangiYilBot")
    def handler(req):
        assert req.url.path=="/botfake-token/sendRichMessage"
        assert b"attach://photo" in req.content and b"image/jpeg" in req.content
        return httpx.Response(200,json={"ok":True})
    with httpx.Client(transport=httpx.MockTransport(handler)) as c:
        assert deliver_content(c,"fake-token",123,"CI",custom=b"test photo",rich=True)=="sent"

def test_color_button_without_label_rejected():
    with pytest.raises(HTTPException):
        checked_content(MessageContent(body="CI",button_style="success"))
