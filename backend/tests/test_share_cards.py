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
