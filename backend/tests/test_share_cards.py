import io
from uuid import UUID
from PIL import Image
from backend.share_cards import sign,valid_signature,photo_result,render_card,TTL,clean_name
TID=UUID("00000000-0000-4000-8000-000000000001")
def test_signed_photo_bound_to_tree_language_and_expiry():
    sig=sign("test-secret",TID,"uz",1000+TTL)
    assert valid_signature("test-secret",TID,"uz",1000+TTL,sig,1000)
    assert not valid_signature("test-secret",TID,"ru",1000+TTL,sig,1000)
    assert not valid_signature("other",TID,"uz",1000+TTL,sig,1000)
    assert not valid_signature("test-secret",TID,"uz",1000+TTL,sig,1000+TTL)
def test_native_photo_message_has_real_button_and_plain_caption():
    for lang in ("uz","ru","en"):
        r=photo_result("YangiYil202Bot",TID,"<b>Дру́г</b>",lang,"https://example.invalid/photo")
        assert r["type"]=="photo" and "parse_mode" not in r
        assert "Дру́г" in r["caption"] and "https://" not in r["caption"]
        assert r["reply_markup"]["inline_keyboard"][0][0]["url"].endswith("friends_"+str(TID))
def test_render_jpeg_with_actual_ornaments():
    a=render_card("Друзья","ru",0); b=render_card("Друзья","ru",3)
    assert a!=b
    with Image.open(io.BytesIO(b)) as im:
        assert im.format=="JPEG" and im.size==(900,1125)
    assert len(b)<5_000_000
def test_clean_name():
    assert clean_name("Test\n\u202eUser")=="TestUser"

def test_owner_only_and_prepared_message(monkeypatch):
    from fastapi import HTTPException
    import pytest
    import backend.share_cards as module
    class Row:
        def __init__(self,value): self.value=value
        def fetchone(self): return self.value
    class Conn:
        def __init__(self,value): self.value=value
        def execute(self,sql,params):
            assert "t.owner_user_id=%s" in sql
            assert params==(TID,"owner")
            return Row(self.value)
    monkeypatch.setattr(module,"reserve_auth",lambda *args:None)
    monkeypatch.setenv("VERCEL_ENV","production")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN","synthetic-token")
    monkeypatch.setenv("TELEGRAM_BOT_USERNAME","YangiYil202Bot")
    calls=[]
    class Reply:
        status_code=200
        def json(self): return {"ok":True,"result":{"id":"prepared-test"}}
    def post(url,**kwargs):
        calls.append(kwargs["json"])
        return Reply()
    monkeypatch.setattr(module.httpx,"post",post)
    with pytest.raises(HTTPException) as err:
        module.prepare(TID,module.Prepare(lang="uz"),"owner",Conn(None))
    assert err.value.status_code==404 and calls==[]
    assert module.prepare(TID,module.Prepare(lang="uz"),"owner",Conn({"nickname":"Test","telegram_id":123}))=={"id":"prepared-test"}
    assert calls[0]["user_id"]==123 and calls[0]["result"]["type"]=="photo"
    assert calls[0]["allow_user_chats"] and not calls[0]["allow_channel_chats"]
def test_unsigned_photo_rejected_before_database(monkeypatch):
    from fastapi import HTTPException
    import pytest
    import backend.share_cards as module
    monkeypatch.setenv("VERCEL_ENV","production")
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN","synthetic-token")
    monkeypatch.setattr(module,"connection",lambda:pytest.fail("database must not be opened"))
    with pytest.raises(HTTPException) as err:
        module.photo(TID,"uz",int(module.time.time())+60,"bad")
    assert err.value.status_code==404


def test_card_renderer_handles_localized_long_names_and_count_bounds():
    for lang in ("uz","ru","en"):
        name="Oʻtkirbek Gʻaniyev" if lang=="uz" else "Длинное имя друга" if lang=="ru" else "A very long friend nickname"
        raw=render_card(name*3,lang,100)
        with Image.open(io.BytesIO(raw)) as im:
            assert im.size==(900,1125) and im.mode=="RGB"
        assert len(raw)<5_000_000
    assert render_card("Test","en",-1)==render_card("Test","en",0)
    assert render_card("Test","en",1000)==render_card("Test","en",100)

def test_invitation_button_describes_quiz_in_each_language():
    for lang,label in (("uz","Testni boşlaş"),("ru","Пройти тест"),("en","Take the quiz")):
        r=photo_result("YangiYil202Bot",TID,"Test",lang,"https://example.invalid/photo")
        assert label in r["reply_markup"]["inline_keyboard"][0][0]["text"]

def test_theme_art_and_invitation_variants():
    from backend.share_cards import public_theme_art
    images=[public_theme_art(t) for t in ("newyear","gifts")]
    assert images[0]!=images[1]
    for raw in images:
        with Image.open(io.BytesIO(raw)) as im:
            assert im.size==(420,388) and im.mode=="RGBA" and im.format=="WEBP"
    for lang in ("uz","ru","en"):
        themes=("classic","newyear","gifts")
        cards=[render_card("Test",lang,3,t) for t in themes]
        assert len(set(cards))==3
        for card in cards:
            with Image.open(io.BytesIO(card)) as im:
                assert im.size==(900,1125) and im.format=="JPEG"
        messages=[photo_result("YangiYil202Bot",TID,"Test",lang,"https://example.invalid/photo",t) for t in themes]
        assert len({m["caption"] for m in messages})==3
        assert len({m["reply_markup"]["inline_keyboard"][0][0]["text"] for m in messages})==3

def test_theme_art_response_explicitly_opts_into_public_cache():
    from backend.share_cards import theme_art_image
    response=theme_art_image("newyear")
    assert response.headers["cache-control"]=="public, max-age=3600"
    assert response.media_type=="image/webp"

def test_public_story_is_vertical_and_contains_no_user_data():
    from backend.share_cards import render_public_story, story_art
    first=render_public_story("uz","classic")
    result=render_public_story("uz","classic",8)
    assert first!=result
    for raw in (first,result):
        with Image.open(io.BytesIO(raw)) as im:
            assert im.size==(1080,1920) and im.format=="JPEG"
        assert len(raw)<5_000_000
    response=story_art("ru","gifts",None)
    assert response.media_type=="image/jpeg"
    assert response.headers["cache-control"]=="public, max-age=86400"
