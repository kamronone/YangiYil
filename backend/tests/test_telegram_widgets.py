import zlib
import pytest
from backend.telegram_widgets import widget_html,message_payload,WidgetRequest,COPY

@pytest.mark.parametrize("lang",list(COPY))
@pytest.mark.parametrize("kind",["tree","quiz","timer","card"])
def test_widget_limits_and_private_payload(kind,lang):
    html=widget_html(kind,lang)
    assert len(html.encode())<=32768 and len(zlib.compress(html.encode(),9))<=4096
    method,payload=message_payload(123,"CIYangiYilBot",WidgetRequest(kind=kind,lang=lang))
    assert method=="sendWidget" and payload["chat_id"]==123
    assert payload["protect_content"] and not payload["allow_queries"]
    assert "fetch(" not in html and "<script src" not in html
    assert "reply_markup" not in payload

def test_native_poll():
    method,payload=message_payload(123,"CIYangiYilBot",WidgetRequest(kind="poll"))
    assert method=="sendPoll" and payload["correct_option_ids"]==[1]
    assert payload["options"][1]["text"]=="31" and payload["is_anonymous"]

def test_widget_preview_cannot_send(monkeypatch):
    from backend.telegram_widgets import send_widget
    from fastapi import HTTPException
    monkeypatch.setenv("VERCEL_ENV","preview")
    with pytest.raises(HTTPException) as e:
        send_widget(WidgetRequest(kind="tree"),None,None)
    assert e.value.status_code==503

def test_live_photo_uses_only_configured_telegram_media(monkeypatch):
    from fastapi import HTTPException
    from backend import telegram_widgets
    monkeypatch.setattr(telegram_widgets,"local_live_media",lambda:None)
    monkeypatch.delenv("YANGIYIL_LIVE_VIDEO_FILE_ID",raising=False)
    with pytest.raises(HTTPException):
        message_payload(123,"CIYangiYilBot",WidgetRequest(kind="live"))
    monkeypatch.setenv("YANGIYIL_LIVE_VIDEO_FILE_ID","VideoFileId_12345")
    monkeypatch.setenv("YANGIYIL_LIVE_PHOTO_FILE_ID","PhotoFileId_12345")
    method,payload=message_payload(123,"CIYangiYilBot",WidgetRequest(kind="live"))
    assert method=="sendLivePhoto" and payload["live_photo"]=="VideoFileId_12345"
    assert payload["photo"]=="PhotoFileId_12345"

def test_emoji_id_config_validation(monkeypatch):
    from backend.telegram_widgets import holiday_status_ids
    monkeypatch.setenv("YANGIYIL_HOLIDAY_EMOJI_IDS","123,abc,456,123,https://example.test")
    assert holiday_status_ids()==["123","456"]

def test_bundled_live_photo_multipart(monkeypatch,tmp_path):
    import json
    from backend import telegram_widgets as w
    video=tmp_path/"holiday-live.mp4";photo=tmp_path/"holiday-live.jpg"
    video.write_bytes(b"video");photo.write_bytes(b"photo")
    monkeypatch.setattr(w,"ASSET_DIR",tmp_path)
    monkeypatch.setattr(w,"live_media",lambda:None)
    monkeypatch.setattr(w,"configured_bot_username",lambda:"CIYangiYilBot")
    monkeypatch.setattr(w,"reserve_auth",lambda *a:None)
    monkeypatch.setenv("VERCEL_ENV","production")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN","fake-token")
    class Conn:
        def execute(self,*a):return self
        def fetchone(self):return {"telegram_id":123}
    class Response:
        status_code=200
        def json(self):return {"ok":True}
    def post(url,**kw):
        assert url.endswith("/sendLivePhoto")
        assert kw["data"]["chat_id"]=="123" and kw["data"]["live_photo"]=="attach://video"
        assert kw["files"]["video"][1].read()==b"video"
        assert kw["files"]["still"][1].read()==b"photo"
        return Response()
    monkeypatch.setattr(w.httpx,"post",post)
    assert w.send_widget(w.WidgetRequest(kind="live"),None,Conn())=={"status":"sent"}

def test_public_emoji_pack_is_filtered_and_cached(monkeypatch):
    from backend import telegram_widgets as w
    import httpx
    monkeypatch.delenv("YANGIYIL_HOLIDAY_EMOJI_IDS",raising=False)
    monkeypatch.setattr(w,"_emoji_cache",(0,(),[]))
    calls=[]
    class Client:
        def __init__(self,**kw):pass
        def __enter__(self):return self
        def __exit__(self,*a):pass
        def post(self,url,json):
            calls.append(json)
            assert url.endswith("/getStickerSet")
            return httpx.Response(200,json={"ok":True,"result":{"sticker_type":"custom_emoji","stickers":[
              {"type":"custom_emoji","custom_emoji_id":"123","emoji":"🎄"},
              {"type":"custom_emoji","custom_emoji_id":"456","emoji":"💩"},
              {"type":"regular","custom_emoji_id":"789","emoji":"🎄"},
              {"type":"custom_emoji","custom_emoji_id":"invalid","emoji":"🎁"}]}})
    monkeypatch.setattr(w.httpx,"Client",Client)
    assert w.available_emojis("fake-token")==[{"id":"123","emoji":"🎄"}]
    assert len(calls)==3
    assert w.available_emojis("fake-token")==[{"id":"123","emoji":"🎄"}] and len(calls)==3

@pytest.mark.parametrize("code,expected",[(400,{"status":"failed","reason":"rejected"}),(403,{"status":"failed","reason":"chat_unavailable"}),(429,{"status":"failed","reason":"rate_limited"}),(503,{"status":"uncertain","reason":"telegram_unavailable"}),(200,{"status":"sent"})])
def test_delivery_diagnostics_safe(code,expected):
    import httpx
    from backend.telegram_widgets import delivery_result
    assert delivery_result(httpx.Response(code,json={"ok":code==200,"description":"private data"}))==expected

def test_diagnostics_only_getme(monkeypatch):
    import httpx
    from backend import telegram_widgets as w
    monkeypatch.setenv("VERCEL_ENV","production")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN","fake-token")
    monkeypatch.setattr(w,"configured_bot_username",lambda:"CIYangiYilBot")
    calls=[]
    def post(url,**kw):
        calls.append(url.rsplit("/",1)[1])
        return httpx.Response(200,json={"ok":True,"result":{"id":123,"is_bot":True,"username":"CIYangiYilBot"}})
    monkeypatch.setattr(w.httpx,"post",post)
    result=w.telegram_diagnostics(None)
    assert calls==["getMe"] and result["bot"]=="connected"
    assert result["widget_templates"] and result["delivery_verified"] is False
    assert "fake-token" not in str(result) and "123" not in str(result)
    monkeypatch.setenv("VERCEL_ENV","preview")
    assert w.telegram_diagnostics(None)["bot"]=="unavailable"
    assert calls==["getMe"]

@pytest.mark.parametrize("kind",["timer","poll"])
def test_native_rejection_falls_back_once(monkeypatch,kind):
    import httpx
    from backend import telegram_widgets as w
    monkeypatch.setenv("VERCEL_ENV","production")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN","fake-token")
    monkeypatch.setattr(w,"configured_bot_username",lambda:"CIYangiYilBot")
    monkeypatch.setattr(w,"reserve_auth",lambda *a:None)
    class Conn:
        def execute(self,*a):return self
        def fetchone(self):return {"telegram_id":123}
    calls=[]
    def post(url,**kw):
        calls.append((url.rsplit("/",1)[1],kw["json"]))
        if len(calls)==1:return httpx.Response(400,json={"ok":False,"error_code":400,"description":"Bad Request: format invalid"})
        return httpx.Response(200,json={"ok":True})
    monkeypatch.setattr(w.httpx,"post",post)
    assert w.send_widget(w.WidgetRequest(kind=kind),None,Conn())=={"status":"sent","format":"link"}
    assert len(calls)==2 and calls[1][0]=="sendMessage"
    assert calls[1][1]["chat_id"]==123 and calls[1][1]["reply_markup"]["inline_keyboard"][0][0]["url"].endswith("?startapp=page_games")

@pytest.mark.parametrize("code",[403,429,500,503])
def test_no_fallback_on_permission_or_ambiguous_failure(code):
    import httpx
    from backend.telegram_widgets import definitive_rejection
    assert not definitive_rejection(httpx.Response(code,json={"ok":False,"error_code":code}))

def test_transport_loggers_disabled():
    import logging
    import backend.main
    for name in ("httpx","httpcore"):
        assert not logging.getLogger(name).isEnabledFor(logging.CRITICAL)

@pytest.mark.parametrize("has_widget", [True,False])
def test_native_widget_response_is_verified(monkeypatch,has_widget):
    import httpx
    from backend import telegram_widgets as w
    monkeypatch.setenv("VERCEL_ENV","production")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN","fake-token")
    monkeypatch.setattr(w,"configured_bot_username",lambda:"CIYangiYilBot")
    monkeypatch.setattr(w,"reserve_auth",lambda *a:None)
    class Conn:
        def execute(self,*a):return self
        def fetchone(self):return {"telegram_id":123}
    calls=[]
    def post(url,**kw):
        calls.append(url.rsplit("/",1)[1])
        return httpx.Response(200,json={"ok":True,"result":{"widget":{"html":"<p>Test</p>"}} if has_widget else {"text":"test"}})
    monkeypatch.setattr(w.httpx,"post",post)
    result=w.send_widget(w.WidgetRequest(kind="tree"),None,Conn())
    assert calls==["sendWidget"]
    assert result==({"status":"sent","format":"widget"} if has_widget else {"status":"uncertain","reason":"telegram_unavailable"})

def test_unavailable_method_is_definitive_only_for_explicit_rejection():
    import httpx
    from backend.telegram_widgets import definitive_rejection
    assert definitive_rejection(httpx.Response(404,json={"ok":False,"error_code":404}))
    assert not definitive_rejection(httpx.Response(404,text="Not Found"))


@pytest.mark.parametrize("mode",["photo_ok","photo_rejected","photo_timeout","photo_forbidden"])
def test_production_chat_tree_delivery(monkeypatch,mode):
    import json
    import httpx
    from backend import telegram_widgets as w
    monkeypatch.setenv("VERCEL_ENV","production")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN","fake-token")
    monkeypatch.setenv("YANGIYIL_CHAT_RELAY_SECRET","synthetic-test-secret-"*3)
    monkeypatch.setenv("YANGIYIL_CHAT_GAMES_ENABLED","true")
    monkeypatch.delenv("YANGIYIL_NATIVE_WIDGETS_ENABLED",raising=False)
    monkeypatch.setattr(w,"configured_bot_username",lambda:"CIYangiYilBot")
    monkeypatch.setattr(w,"reserve_auth",lambda *a:None)
    class Conn:
        def execute(self,*a):return self
        def fetchone(self):return {"telegram_id":123}
    calls=[]
    def post(url,**kw):
        method=url.rsplit("/",1)[1]
        calls.append(method)
        if method=="sendPhoto":
            assert kw["data"]["chat_id"]=="123"
            assert "0/10" in kw["data"]["caption"]
            assert json.loads(kw["data"]["reply_markup"])["inline_keyboard"][0][0]["callback_data"]=="yyg:tree:uz:0:0:add"
            filename,png,mime=kw["files"]["photo"]
            assert filename=="tree.png" and mime=="image/png" and png.startswith(b"\x89PNG\r\n\x1a\n")
            if mode=="photo_timeout":raise httpx.ConnectTimeout("synthetic")
            if mode=="photo_forbidden":return httpx.Response(403,json={"ok":False,"description":"Forbidden"})
            if mode=="photo_rejected":return httpx.Response(400,json={"ok":False,"error_code":400,"description":"Bad Request: invalid photo"})
            return httpx.Response(200,json={"ok":True,"result":{"message_id":42,"photo":[{"file_id":"synthetic"}]}})
        assert method=="sendMessage"
        assert kw["json"]["chat_id"]==123
        assert kw["json"]["reply_markup"]["inline_keyboard"][0][0]["callback_data"]=="yyg:tree:uz:0:0:add"
        return httpx.Response(200,json={"ok":True,"result":{"message_id":42,"text":"tree"}})
    monkeypatch.setattr(w.httpx,"post",post)
    result=w.send_widget(w.WidgetRequest(kind="tree"),None,Conn())
    if mode in ("photo_ok","photo_rejected"):
        assert result=={"status":"sent","format":"chat_game"}
    elif mode=="photo_timeout":
        assert result=={"status":"uncertain","reason":"telegram_unavailable"}
    else:
        assert result=={"status":"failed","reason":"chat_unavailable"}
    assert calls==(["sendPhoto","sendMessage"] if mode=="photo_rejected" else ["sendPhoto"])
