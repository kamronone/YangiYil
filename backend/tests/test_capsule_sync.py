from uuid import UUID
from datetime import date
from cryptography.fernet import Fernet
from backend.api import capsule_key,legacy_capsule_key,Letter
def test_legacy_capsule_keys_are_stable_and_account_scoped(monkeypatch):
    monkeypatch.setenv("CAPSULE_ENCRYPTION_KEY",Fernet.generate_key().decode())
    user=UUID("11111111-1111-4111-8111-111111111111")
    other=UUID("22222222-2222-4222-8222-222222222222")
    day=date(2027,1,1)
    key=legacy_capsule_key(user,day,"letter",0)
    assert key==legacy_capsule_key(user,day,"letter",0)
    assert key!=legacy_capsule_key(user,day,"letter",1)
    assert key!=legacy_capsule_key(other,day,"letter",0)
    assert key!=legacy_capsule_key(user,day,"other",0)
    assert key!=capsule_key(user,"request",key)
def test_letter_request_id_is_optional():
    assert Letter(letter="hello",open_on=date(2027,1,1)).request_id is None
