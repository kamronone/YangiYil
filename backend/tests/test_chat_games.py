from backend.chat_games import game_payload, callback_edit

def query(kind,lang="uz",n=0,score=0,action="add",sender=12):
    payload=game_payload(kind,lang,n,score)
    return {"id":"cb","from":{"id":sender},"message":{"chat":{"id":12,"type":"private"},"message_id":7,**payload},"data":f"yyg:{kind}:{lang}:{n}:{score}:{action}"}

def test_tree_steps_and_restart():
    for n in range(10):
        p=callback_edit(query("tree",n=n))
        assert p["chat_id"]==12 and p["message_id"]==7
        assert f"{n+1}/10" in p["text"]
    assert callback_edit(query("tree",n=10)) is None
    assert "0/10" in callback_edit(query("tree",n=10,action="reset"))["text"]

def test_quiz_score_and_rejections():
    assert "1/1" in callback_edit(query("quiz",action="0"))["text"]
    assert "0/1" in callback_edit(query("quiz",action="1"))["text"]
    assert "10/10" in callback_edit(query("quiz",n=9,score=9,action="0"))["text"]
    assert callback_edit(query("tree",sender=13)) is None
    q=query("tree")
    q["message"]["chat"]["type"]="group"
    assert callback_edit(q) is None
    q=query("tree")
    q["message"]["reply_markup"]={"inline_keyboard":[]}
    assert callback_edit(q) is None

def test_card_and_timer():
    assert "Yangi yilingiz muborak" in callback_edit(query("card",action="open"))["text"]
    assert "Yangi yilga qoldi" in callback_edit(query("timer",action="refresh"))["text"]

def test_photo_tree_preserves_media_mode():
    q=query("tree",n=9)
    q["message"]["photo"]=[{"file_id":"synthetic"}]
    p=callback_edit(q)
    assert p["_tree_count"]==10 and "10/10" in p["text"]
    q=query("tree",n=10,action="reset")
    q["message"]["photo"]=[{"file_id":"synthetic"}]
    assert callback_edit(q)["_tree_count"]==0

def test_all_raster_tree_states_are_distinct():
    import io
    from PIL import Image
    from backend.chat_game_art import tree_png
    import pytest
    states=[tree_png(i) for i in range(11)]
    assert len(set(states))==11
    for png in states:
        with Image.open(io.BytesIO(png)) as im:
            assert im.format=="PNG" and im.size==(720,760)
    with pytest.raises(ValueError):
        tree_png(11)


def test_signed_photo_callback_sends_multipart(monkeypatch):
    import hashlib,hmac,json,time
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    import httpx
    from backend import chat_games as g
    secret="synthetic-relay-secret-"*3
    monkeypatch.setenv("VERCEL_ENV","production")
    monkeypatch.setenv("YANGIYIL_CHAT_RELAY_SECRET",secret)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN","synthetic-token")
    app=FastAPI()
    app.include_router(g.router)
    client=TestClient(app)
    calls=[]
    class TelegramClient:
        def __init__(self,**kw):pass
        async def __aenter__(self):return self
        async def __aexit__(self,*a):pass
        async def post(self,url,**kw):
            calls.append(url.rsplit("/",1)[1])
            assert calls[-1]=="editMessageMedia"
            assert kw["data"]["chat_id"]=="12" and kw["data"]["message_id"]=="7"
            media=json.loads(kw["data"]["media"])
            assert media["type"]=="photo" and media["media"]=="attach://tree"
            assert "1/10" in media["caption"]
            assert kw["files"]["tree"][1].startswith(b"\x89PNG\r\n\x1a\n")
            return httpx.Response(200,json={"ok":True,"result":{"message_id":7}})
    monkeypatch.setattr(g.httpx,"AsyncClient",TelegramClient)
    q=query("tree")
    q["message"]["photo"]=[{"file_id":"synthetic"}]
    raw=json.dumps(q).encode()
    stamp=str(int(time.time()))
    signature=hmac.new(secret.encode(),stamp.encode()+b"."+raw,hashlib.sha256).hexdigest()
    headers={"x-yy-time":stamp,"x-yy-signature":signature}
    path="/api/bot/chat-game-callback"
    assert client.post(path,content=raw).status_code==403
    assert client.post(path,content=raw+b" ",headers=headers).status_code==403
    old=str(int(time.time())-120)
    old_sig=hmac.new(secret.encode(),old.encode()+b"."+raw,hashlib.sha256).hexdigest()
    assert client.post(path,content=raw,headers={"x-yy-time":old,"x-yy-signature":old_sig}).status_code==403
    assert not calls
    result=client.post(path,content=raw,headers=headers)
    assert result.status_code==200 and result.json()=={"ok":True}
    assert calls==["editMessageMedia"]
