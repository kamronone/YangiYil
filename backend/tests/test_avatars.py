from backend.avatars import safe_photo_url,avatars_enabled
from backend.friends import Attempt,AvatarConsent
from uuid import UUID
def test_safe_photo_url():
    url="https://t.me/i/userpic/320/AbC-123.jpeg"
    assert safe_photo_url(url)==url
    for bad in (None,"http://t.me/i/userpic/320/a.jpeg","https://t.me.evil.example/i/userpic/320/a.jpeg","https://t.me@evil.example/i/userpic/320/a.jpeg","https://t.me/i/userpic/320/a.jpeg?track=1","https://t.me/other.svg","data:image/png;base64,x"):
        assert safe_photo_url(bad) is None
def test_feature_and_consent_default_off(monkeypatch):
    monkeypatch.delenv("FRIEND_AVATARS_ENABLED",raising=False)
    assert not avatars_enabled()
    assert not AvatarConsent().share_avatar
    assert not Attempt(nickname="Friend",answers=[0]*10,attempt_id=UUID(int=1)).share_avatar
