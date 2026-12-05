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
    assert payload["reply_markup"]["inline_keyboard"][0][0]["style"]=="success"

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
