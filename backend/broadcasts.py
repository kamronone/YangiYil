"""Admin service announcements; verified Telegram write permission or explicit opt-in, persistent opt-out."""
import os
import time
from uuid import UUID
import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from backend.auth import current_user, account_budget, configured_bot_username
from backend.admin import admin_budget
from backend.db import connection
from backend.security import reserve_auth
from backend.notification_worker import deliver

router=APIRouter(prefix="/api")
MAX_RECIPIENTS=5000
STATUSES=("pending","sending","sent","failed","uncertain","skipped")

class Consent(BaseModel):
    enabled: bool

class Campaign(BaseModel):
    id: UUID
    body: str=Field(min_length=1,max_length=1000)
    expected_recipients: int=Field(ge=1,le=MAX_RECIPIENTS)
    recipient_ids: list[UUID] | None=Field(default=None,min_length=1,max_length=500)

@router.get("/broadcast/preferences",dependencies=[Depends(account_budget)])
def preferences(user=Depends(current_user),conn=Depends(connection)):
    row=conn.execute("""SELECT (broadcast_opted_in_at IS NOT NULL AND broadcast_opted_out_at IS NULL) AS enabled,
        broadcast_opted_out_at IS NOT NULL AS opted_out FROM users WHERE id=%s""",(user,)).fetchone()
    return dict(row)

@router.put("/broadcast/preferences",dependencies=[Depends(account_budget)])
def consent(data:Consent,user=Depends(current_user),conn=Depends(connection)):
    conn.execute("""UPDATE users SET broadcast_opted_in_at=CASE WHEN %s THEN coalesce(broadcast_opted_in_at,now()) ELSE NULL END,
        broadcast_opted_out_at=CASE WHEN %s THEN NULL ELSE now() END WHERE id=%s""",(data.enabled,data.enabled,user))
    conn.commit()
    return {"enabled":data.enabled,"opted_out":not data.enabled}

def recipient_count(conn):
    return conn.execute("SELECT count(*) AS n FROM users WHERE broadcast_opted_in_at IS NOT NULL AND broadcast_opted_out_at IS NULL") .fetchone()["n"]

def summary(conn,campaign):
    row=conn.execute("SELECT id,body,created_at FROM admin_broadcasts WHERE id=%s",(campaign,)).fetchone()
    if not row: raise HTTPException(404,"Campaign not found")
    counts=dict.fromkeys(STATUSES,0)
    counts.update({r["status"]:r["n"] for r in conn.execute("SELECT status,count(*) AS n FROM admin_broadcast_recipients WHERE broadcast_id=%s GROUP BY status",(campaign,)).fetchall()})
    return {**row,"counts":counts,"total":sum(counts.values())}

def sending_enabled():
    return os.getenv("VERCEL_ENV")=="production" and bool(os.getenv("TELEGRAM_BOT_TOKEN")) and bool(configured_bot_username())

@router.get("/admin/broadcasts")
def campaigns(user=Depends(admin_budget),conn=Depends(connection)):
    ids=conn.execute("SELECT id FROM admin_broadcasts ORDER BY created_at DESC,id DESC LIMIT 10").fetchall()
    return {"eligible":recipient_count(conn),"registered":conn.execute("SELECT count(*) AS n FROM users").fetchone()["n"],"can_send":sending_enabled(),"campaigns":[summary(conn,r["id"]) for r in ids]}

@router.post("/admin/broadcasts",status_code=201)
def create(data:Campaign,user=Depends(admin_budget),conn=Depends(connection)):
    body=data.body.strip()
    if not body or "\x00" in body: raise HTTPException(422,"Invalid message")
    selected=set(data.recipient_ids) if data.recipient_ids is not None else None
    if selected is not None and (len(selected)!=len(data.recipient_ids) or len(selected)!=data.expected_recipients):
        raise HTTPException(422,"Invalid recipient selection")
    # Serialize campaign creation, snapshot the currently consenting audience, and keep retries idempotent.
    conn.execute("SELECT pg_advisory_xact_lock(2027120501)")
    existing=conn.execute("SELECT body,created_by FROM admin_broadcasts WHERE id=%s",(data.id,)).fetchone()
    if existing:
        if existing["body"]!=body or existing["created_by"]!=user: raise HTTPException(409,"Campaign ID already used")
        existing_ids={r["user_id"] for r in conn.execute("SELECT user_id FROM admin_broadcast_recipients WHERE broadcast_id=%s",(data.id,)).fetchall()}
        if len(existing_ids)!=data.expected_recipients or (selected is not None and existing_ids!=selected):
            raise HTTPException(409,"Campaign recipient selection changed")
        return summary(conn,data.id)
    if selected is None:
        rows=conn.execute("SELECT id FROM users WHERE broadcast_opted_in_at IS NOT NULL AND broadcast_opted_out_at IS NULL ORDER BY id LIMIT %s FOR SHARE",(MAX_RECIPIENTS+1,)).fetchall()
    else:
        rows=conn.execute("SELECT id FROM users WHERE id=ANY(%s::uuid[]) AND broadcast_opted_in_at IS NOT NULL AND broadcast_opted_out_at IS NULL ORDER BY id FOR SHARE",(list(selected),)).fetchall()
    if len(rows)!=data.expected_recipients: raise HTTPException(409,"Recipient count changed; refresh first")
    if len(rows)>MAX_RECIPIENTS: raise HTTPException(409,"Recipient limit")
    conn.execute("INSERT INTO admin_broadcasts(id,created_by,body) VALUES (%s,%s,%s)",(data.id,user,body))
    conn.execute("INSERT INTO admin_broadcast_recipients(broadcast_id,user_id) SELECT %s,unnest(%s::uuid[])",(data.id,[r["id"] for r in rows]))
    conn.commit()
    return summary(conn,data.id)

class TestMessage(BaseModel):
    body: str=Field(min_length=1,max_length=1000)

def broadcast_text(body):
    return body+"\n\nYangiYil · Sozlamalar / Настройки: https://t.me/"+configured_bot_username()+"?startapp"

@router.post("/admin/broadcasts/test")
def test_delivery(data:TestMessage,user=Depends(admin_budget),conn=Depends(connection)):
    if not sending_enabled(): raise HTTPException(403,"Production delivery only")
    body=data.body.strip()
    if not body or "\x00" in body: raise HTTPException(422,"Invalid message")
    recipient=conn.execute("SELECT telegram_id FROM users WHERE id=%s",(user,)).fetchone()
    if not recipient: raise HTTPException(403,"Admin access denied")
    reserve_auth("admin:broadcast:test:"+str(user),conn,1)
    with httpx.Client(timeout=3,follow_redirects=False) as client:
        status=deliver(client,os.environ["TELEGRAM_BOT_TOKEN"],recipient["telegram_id"],"🧪 TEST · YangiYil\n\n"+broadcast_text(body))
    return {"status":status}

@router.post("/admin/broadcasts/{campaign}/send")
def send_batch(campaign:UUID,user=Depends(admin_budget),conn=Depends(connection)):
    if not sending_enabled(): raise HTTPException(403,"Production delivery only")
    reserve_auth("admin:broadcast:send",conn,6)
    summary(conn,campaign)
    # Interrupted delivery is ambiguous, not safe to repeat.
    conn.execute("UPDATE admin_broadcast_recipients SET status='uncertain' WHERE broadcast_id=%s AND status='sending' AND claimed_at<now()-interval '5 minutes'",(campaign,))
    conn.commit()
    deadline=time.monotonic()+6
    with httpx.Client(timeout=3,follow_redirects=False) as client:
        for _ in range(10):
            if time.monotonic()>=deadline: break
            row=conn.execute("""UPDATE admin_broadcast_recipients SET status='sending',claimed_at=now()
                WHERE (broadcast_id,user_id)=(SELECT broadcast_id,user_id FROM admin_broadcast_recipients
                WHERE broadcast_id=%s AND status='pending' ORDER BY user_id FOR UPDATE SKIP LOCKED LIMIT 1)
                RETURNING user_id""",(campaign,)).fetchone()
            conn.commit()
            if not row: break
            recipient=conn.execute("""SELECT u.telegram_id,b.body FROM users u JOIN admin_broadcasts b ON b.id=%s
                WHERE u.id=%s AND u.broadcast_opted_in_at IS NOT NULL AND u.broadcast_opted_out_at IS NULL AND u.broadcast_opted_in_at<=b.created_at""",(campaign,row["user_id"])).fetchone()
            status=deliver(client,os.environ["TELEGRAM_BOT_TOKEN"],recipient["telegram_id"],broadcast_text(recipient["body"])) if recipient else "skipped"
            conn.execute("UPDATE admin_broadcast_recipients SET status=%s WHERE broadcast_id=%s AND user_id=%s AND status='sending'",(status,campaign,row["user_id"]))
            conn.commit()
            if status=="uncertain": break
    return summary(conn,campaign)
