"""Offline verification of a Fernet recovery key against an encrypted test token.
No database connections, no network requests, no output of key or plaintext.
Run interactively on a trusted device, never as a public API endpoint.
"""
import base64
import binascii
import getpass
import secrets
from cryptography.fernet import Fernet, InvalidToken

def validate_key(key: str) -> Fernet:
    raw = base64.b64decode(key.encode("ascii"), altchars=b"-_", validate=True)
    if len(raw) != 32 or base64.urlsafe_b64encode(raw).decode("ascii") != key:
        raise ValueError("Invalid Fernet key")
    return Fernet(key.encode("ascii"))

def recovery_probe(primary: str, backup: str) -> bool:
    try:
        a, b = validate_key(primary), validate_key(backup)
        probe = secrets.token_bytes(32)
        return secrets.compare_digest(b.decrypt(a.encrypt(probe)), probe)
    except (ValueError, TypeError, UnicodeError, InvalidToken, binascii.Error):
        return False

def main() -> int:
    try:
        primary = getpass.getpass("Original key (hidden): ")
        backup = getpass.getpass("Recovery copy (hidden): ")
        if recovery_probe(primary, backup):
            print("PASS: recovery copy matches.")
            return 0
        print("FAIL: invalid or different recovery key.")
        return 1
    except (EOFError, KeyboardInterrupt):
        print("Cancelled.")
        return 2

if __name__ == "__main__":
    raise SystemExit(main())
