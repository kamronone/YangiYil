from cryptography.fernet import Fernet
from backend.capsule_recovery import recovery_probe

def test_matching_recovery_copy():
    key = Fernet.generate_key().decode()
    assert recovery_probe(key, key)

def test_different_recovery_copy():
    assert not recovery_probe(Fernet.generate_key().decode(), Fernet.generate_key().decode())

def test_invalid_recovery_copy():
    key = Fernet.generate_key().decode()
    for invalid in ("", "bad", "é"*44, key + "=", " " + key):
        assert not recovery_probe(key, invalid)
