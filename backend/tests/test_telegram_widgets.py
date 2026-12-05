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
