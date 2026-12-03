"""Explicit maintenance command; run only on the configured YangiYil database."""
from backend.db import connection

def cleanup():
    result={}
    for conn in connection():
        for table,sql in (
            ("expired_sessions","DELETE FROM sessions WHERE expires_at<=now()"),
            ("expired_challenges","DELETE FROM passkey_challenges WHERE expires_at<=now()"),
            ("expired_replays","DELETE FROM telegram_login_replays WHERE expires_at<=now()"),
            ("old_rate_buckets","DELETE FROM auth_rate_buckets WHERE bucket<now()-interval '1 day'"),
        ):
            result[table]=conn.execute(sql).rowcount
        conn.commit()
    return result

if __name__=="__main__":
    print(cleanup())
