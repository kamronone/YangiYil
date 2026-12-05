import hashlib
import hmac
import json
import os
import secrets
import re
import time
from urllib.parse import parse_qsl
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from backend.db import connection
from backend.security import auth_budget, reserve_auth
from backend.avatars import avatars_enabled,safe_photo_url

router = APIRouter(prefix="/api/auth")
bearer = HTTPBearer(auto_error=False)

def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()

def verify_telegram(raw: str, bot_token: str, now: int | None = None) -> dict:
    try:
        items = parse_qsl(raw, keep_blank_values=True, strict_parsing=True, max_num_fields=30)
        fields = dict(items)
        if len(items) != len(fields):
            raise ValueError()
        signature = fields.pop("hash")
        if not re.fullmatch(r"[0-9a-f]{64}",signature):
            raise ValueError()
        secret = hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest()
        message = "\n".join(f"{k}={v}" for k,v in sorted(fields.items()))
        expected = hmac.new(secret, message.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, signature):
            raise ValueError()
        age = (int(time.time()) if now is None else now) - int(fields["auth_date"])
        if not 0 <= age <= 300:
            raise ValueError()
        user = json.loads(fields["user"])
        if not isinstance(user,dict) or type(user["id"]) is not int or not 0 < user["id"] < 2**63:
            raise ValueError()
        if not isinstance(user["first_name"], str) or "\x00" in user["first_name"]:
            raise ValueError()
        return user
    except (ValueError, KeyError, TypeError, OverflowError, RecursionError):
        raise HTTPException(401, "Invalid Telegram authorization") from None

def safe_telegram_username(value):
    return value if isinstance(value,str) and re.fullmatch(r"[A-Za-z0-9_]{1,32}",value) else None

def configured_bot_username() -> str:
    name=os.getenv("TELEGRAM_BOT_USERNAME","").removeprefix("@")
    return name if re.fullmatch(r"[A-Za-z0-9_]{2,29}bot",name,re.I) else ""

@router.get("/config")
def public_config():
    # Only public launch metadata, never the bot token or webhook secret.
    return {"bot_username":configured_bot_username()}

class TelegramLogin(BaseModel):
    init_data: str = Field(min_length=1,max_length=8192)

def valid_credentials(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
    if credentials is None or not re.fullmatch(r"[A-Za-z0-9_-]{43}",credentials.credentials):
        raise HTTPException(401,"Authentication required")
    return credentials

def current_user(credentials: HTTPAuthorizationCredentials = Depends(valid_credentials), conn=Depends(connection)):
    row = conn.execute("SELECT user_id FROM sessions WHERE token_hash=%s AND expires_at>now() AND telegram_authenticated", (digest(credentials.credentials),)).fetchone()
    if row is None:
        raise HTTPException(401,"Session expired")
    return row["user_id"]

def account_budget(request:Request,user=Depends(current_user),conn=Depends(connection)):
    # Use fixed scopes, not attacker-controlled paths. Reserve before mutation.
    read=request.method in ("GET","HEAD")
    reserve_auth("account:"+str(user)+(":read" if read else ":write"),conn,180 if read else 60)

@router.post("/telegram",dependencies=[Depends(auth_budget)])
def telegram_login(data: TelegramLogin, conn=Depends(connection)):
    bot_token = os.environ.get("TELEGRAM_BOT_TOKEN")
    if not bot_token:
        raise HTTPException(503,"Telegram not configured")
    user = verify_telegram(data.init_data,bot_token)
    # The verified signature, not raw URL encoding, identifies the signed login.
    fields=dict(parse_qsl(data.init_data,keep_blank_values=True,strict_parsing=True,max_num_fields=30))
    replay=conn.execute("INSERT INTO telegram_login_replays(signature_hash,expires_at) VALUES (%s,now()+interval '6 minutes') ON CONFLICT DO NOTHING RETURNING signature_hash",(digest(fields["hash"]),)).fetchone()
    if replay is None:
        raise HTTPException(401,"Authorization already used; reopen Telegram")
    name = user["first_name"].strip()[:100] or "Telegram"
    row = conn.execute("INSERT INTO users(telegram_id,display_name,telegram_username) VALUES (%s,%s,%s) ON CONFLICT(telegram_id) DO UPDATE SET display_name=EXCLUDED.display_name,telegram_username=EXCLUDED.telegram_username RETURNING id", (user["id"],name,safe_telegram_username(user.get("username")))).fetchone()
    # Only the verified, Telegram-signed flag grants native write access.
    # An explicit in-app opt-out persists across later logins.
    if user.get("allows_write_to_pm") is True:
        conn.execute("""UPDATE users SET broadcast_opted_in_at=coalesce(broadcast_opted_in_at,now())
            WHERE id=%s AND broadcast_opted_out_at IS NULL""",(row["id"],))
    if avatars_enabled():
        conn.execute("UPDATE users SET telegram_photo_url=%s WHERE id=%s",(safe_photo_url(user.get("photo_url")),row["id"]))
    token = secrets.token_urlsafe(32)
    expires = datetime.now(timezone.utc)+timedelta(hours=12)
    conn.execute("INSERT INTO sessions(token_hash,user_id,expires_at,telegram_authenticated) VALUES (%s,%s,%s,true)", (digest(token),row["id"],expires))
    conn.commit()
    return {"access_token":token,"token_type":"bearer","expires_at":expires,"user_id":row["id"],"display_name":name,"bot_username":configured_bot_username(),"start_param":fields.get("start_param","")}

def recent_user(user=Depends(current_user),credentials=Depends(bearer),conn=Depends(connection)):
    row=conn.execute("SELECT 1 FROM sessions WHERE token_hash=%s AND user_id=%s AND expires_at>now() AND authenticated_at>now()-interval '15 minutes'",(digest(credentials.credentials),user)).fetchone()
    if row is None:
        raise HTTPException(403,"Recent authentication required")
    return user

@router.post("/logout",status_code=204)
def logout(user=Depends(current_user),credentials=Depends(bearer),conn=Depends(connection)):
    conn.execute("DELETE FROM sessions WHERE token_hash=%s AND user_id=%s",(digest(credentials.credentials),user))
    conn.commit()

@router.get("/sessions")
def session_summary(user=Depends(current_user),conn=Depends(connection)):
    count=conn.execute("SELECT count(*) AS n FROM sessions WHERE user_id=%s AND expires_at>now()",(user,)).fetchone()["n"]
    return {"active":count}

@router.post("/sessions/revoke-others")
def revoke_others(user=Depends(recent_user),credentials=Depends(bearer),conn=Depends(connection)):
    result=conn.execute("DELETE FROM sessions WHERE user_id=%s AND token_hash<>%s",(user,digest(credentials.credentials)))
    count=result.rowcount
    conn.commit()
    return {"revoked":count}

@router.get("/me")
def me(user=Depends(current_user),conn=Depends(connection)):
    row=conn.execute("SELECT id,display_name FROM users WHERE id=%s",(user,)).fetchone()
    if row is None: raise HTTPException(401,"Session expired")
    return {"user_id":row["id"],"display_name":row["display_name"],"bot_username":configured_bot_username()}
