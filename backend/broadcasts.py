"""Admin service announcements; verified Telegram write permission or explicit opt-in, persistent opt-out."""
import os
import base64
import binascii
import io
import json
from PIL import Image, ImageOps
import time
from uuid import UUID
from typing import Literal
from datetime import datetime, timedelta, timezone
import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, AwareDatetime
from backend.auth import current_user, account_budget, configured_bot_username
from backend.admin import admin_budget
from backend.db import connection, sync_connection
from backend.security import reserve_auth
from backend.notification_worker import deliver

router=APIRouter(prefix="/api")
MAX_RECIPIENTS=5000
STATUSES=("pending","sending","sent","failed","uncertain","skipped")

class Consent(BaseModel):
    enabled: bool

class MessageContent(BaseModel):
    body: str=Field(min_length=1,max_length=1000)
    photo: Literal["newyear","gifts"] | None=None
    custom_photo: str | None=Field(default=None,min_length=4,max_length=240000)
    button: str | None=Field(default=None,min_length=1,max_length=40)
    rich: bool=False
    button_style: Literal["default","primary","success","danger"]="default"

class Campaign(MessageContent):
    id: UUID
    expected_recipients: int=Field(ge=1,le=MAX_RECIPIENTS)
    recipient_ids: list[UUID] | None=Field(default=None,min_length=1,max_length=500)
    scheduled_at: AwareDatetime | None=None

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
    row=conn.execute("SELECT id,body,created_at,photo,button,rich,button_style,scheduled_at,cancelled_at,(custom_photo IS NOT NULL) AS has_custom_photo FROM admin_broadcasts WHERE id=%s",(campaign,)).fetchone()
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

def checked_content(data):
    body=data.body.strip()
    button=data.button.strip() if data.button is not None else None
    if not body or "\x00" in body or (button is not None and (not button or any(ord(c)<32 for c in button))):
        raise HTTPException(422,"Invalid message")
    if data.photo and data.custom_photo:
        raise HTTPException(422,"Choose only one photo")
    if (data.photo or data.custom_photo) and len(body.encode("utf-16-le"))//2>800:
        raise HTTPException(422,"Photo caption exceeds 800 UTF-16 units")
    if button is None and data.button_style!="default":
        raise HTTPException(422,"Button label required")
    return body,button

MAX_PHOTO_BYTES=180000

def normalize_photo(encoded):
    if encoded is None:
        return None
    try:
        raw=base64.b64decode(encoded,validate=True)
        if not raw or len(raw)>MAX_PHOTO_BYTES:
            raise ValueError()
        with Image.open(io.BytesIO(raw)) as source:
            if source.format!="JPEG" or max(source.size)>1600 or min(source.size)<1 or max(source.size)/min(source.size)>20:
                raise ValueError()
            source.load()
            im=ImageOps.exif_transpose(source).convert("RGB")
            im.thumbnail((1200,1200))
            clean=Image.new("RGB",im.size)
            clean.paste(im)
            im=clean
            # Re-encode to remove metadata and prevent hidden payloads.
            for quality in (86,74,62,48,35):
                out=io.BytesIO()
                im.save(out,"JPEG",quality=quality,optimize=True)
                result=out.getvalue()
                if len(result)<=MAX_PHOTO_BYTES:
                    return result
        raise ValueError()
    except (ValueError,OSError,binascii.Error,Image.DecompressionBombError):
        raise HTTPException(422,"Invalid or oversized JPEG photo") from None

@router.get("/admin/broadcasts/{campaign}/photo")
def campaign_photo(campaign:UUID,user=Depends(admin_budget),conn=Depends(connection)):
    row=conn.execute("SELECT custom_photo FROM admin_broadcasts WHERE id=%s",(campaign,)).fetchone()
    if not row or not row["custom_photo"]:
        raise HTTPException(404,"Photo not found")
    return {"jpeg":base64.b64encode(row["custom_photo"]).decode("ascii")}

@router.post("/admin/broadcasts",status_code=201)
def create(data:Campaign,user=Depends(admin_budget),conn=Depends(connection)):
    body,button=checked_content(data)
    custom=normalize_photo(data.custom_photo)
    selected=set(data.recipient_ids) if data.recipient_ids is not None else None
    if selected is not None and (len(selected)!=len(data.recipient_ids) or len(selected)!=data.expected_recipients):
        raise HTTPException(422,"Invalid recipient selection")
    # Serialize campaign creation, snapshot the currently consenting audience, and keep retries idempotent.
    conn.execute("SELECT pg_advisory_xact_lock(2027120501)")
    existing=conn.execute("SELECT body,created_by,photo,button,custom_photo,scheduled_at,rich,button_style FROM admin_broadcasts WHERE id=%s",(data.id,)).fetchone()
    if existing:
        if existing["body"]!=body or existing["created_by"]!=user or existing["photo"]!=data.photo or existing["button"]!=button or existing["custom_photo"]!=custom or existing["scheduled_at"]!=data.scheduled_at or existing["rich"]!=data.rich or existing["button_style"]!=data.button_style: raise HTTPException(409,"Campaign ID already used")
        existing_ids={r["user_id"] for r in conn.execute("SELECT user_id FROM admin_broadcast_recipients WHERE broadcast_id=%s",(data.id,)).fetchall()}
        if len(existing_ids)!=data.expected_recipients or (selected is not None and existing_ids!=selected):
            raise HTTPException(409,"Campaign recipient selection changed")
        return summary(conn,data.id)
    if data.scheduled_at is not None:
        now=datetime.now(timezone.utc)
        if not now<data.scheduled_at<=now+timedelta(days=30):
            raise HTTPException(422,"Schedule must be within the next 30 days")
    if selected is None:
        rows=conn.execute("SELECT id FROM users WHERE broadcast_opted_in_at IS NOT NULL AND broadcast_opted_out_at IS NULL ORDER BY id LIMIT %s FOR SHARE",(MAX_RECIPIENTS+1,)).fetchall()
    else:
        rows=conn.execute("SELECT id FROM users WHERE id=ANY(%s::uuid[]) AND broadcast_opted_in_at IS NOT NULL AND broadcast_opted_out_at IS NULL ORDER BY id FOR SHARE",(list(selected),)).fetchall()
    if len(rows)!=data.expected_recipients: raise HTTPException(409,"Recipient count changed; refresh first")
    if len(rows)>MAX_RECIPIENTS: raise HTTPException(409,"Recipient limit")
    if custom and conn.execute("SELECT count(*) AS n FROM admin_broadcasts WHERE custom_photo IS NOT NULL").fetchone()["n"]>=200:
        raise HTTPException(409,"Photo storage limit")
    conn.execute("INSERT INTO admin_broadcasts(id,created_by,body,photo,button,custom_photo,scheduled_at,rich,button_style) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)",(data.id,user,body,data.photo,button,custom,data.scheduled_at,data.rich,data.button_style))
    conn.execute("INSERT INTO admin_broadcast_recipients(broadcast_id,user_id) SELECT %s,unnest(%s::uuid[])",(data.id,[r["id"] for r in rows]))
    conn.commit()
    return summary(conn,data.id)

class TestMessage(MessageContent):
    pass

def broadcast_text(body):
    return body+"\n\nYangiYil · Sozlamalar / Настройки: https://t.me/"+configured_bot_username()+"?startapp"

def rich_blocks(body,photo,button,custom,test,style):
    url="https://t.me/"+configured_bot_username()+"?startapp"
    blocks=[{"type":"heading","size":2,"text":"🧪 TEST · YangiYil" if test else "🎄 YangiYil 2027"}]
    if photo or custom:
        blocks.append({"type":"photo","photo":{"type":"photo","media":"attach://photo" if custom else "https://yangiyil-preview.vercel.app/api/share/broadcast-art/"+photo}})
    blocks.append({"type":"paragraph","text":body})
    blocks.append({"type":"divider"})
    if button:
        item={"text":button,"url":url}
        if style!="default": item["style"]=style
        blocks.append({"type":"buttons","align":"center","buttons":[item]})
    blocks.append({"type":"footer","text":{"type":"url","text":"YangiYil · Sozlamalar / Настройки","url":url}})
    return blocks

def deliver_content(client,token,chat_id,body,photo=None,button=None,test=False,custom=None,rich=False,button_style="default"):
    text=("🧪 TEST · YangiYil\n\n" if test else "")+broadcast_text(body)
    if not photo and not button and not custom and not rich:
        return deliver(client,token,chat_id,text)
    # No arbitrary external URLs, file paths or parse_mode.
    if photo not in (None,"newyear","gifts") or (photo and custom):
        return "failed"
    payload={"chat_id":chat_id}
    method="sendMessage"
    if rich:
        method="sendRichMessage"
        payload["rich_message"]={"blocks":rich_blocks(body,photo,button,custom,test,button_style),"skip_entity_detection":True}
    elif custom:
        method="sendPhoto"
        payload["caption"]=text
    elif photo:
        method="sendPhoto"
        payload.update(photo="https://yangiyil-preview.vercel.app/api/share/broadcast-art/"+photo,caption=text)
    else:
        payload.update(text=text,link_preview_options={"is_disabled":True})
    if button and not rich:
        item={"text":button,"url":"https://t.me/"+configured_bot_username()+"?startapp"}
        if button_style!="default": item["style"]=button_style
        payload["reply_markup"]={"inline_keyboard":[[item]]}
    try:
        url="https://api.telegram.org/bot"+token+"/"+method
        if custom:
            fields={k:json.dumps(v,ensure_ascii=False) if isinstance(v,dict) else str(v) for k,v in payload.items()}
            response=client.post(url,data=fields,files={"photo":("yangiyil.jpg",custom,"image/jpeg")})
        else:
            response=client.post(url,json=payload)
        if response.status_code>=500 or response.status_code==429: return "uncertain"
        if response.status_code!=200: return "failed"
        return "sent" if response.json().get("ok") is True else "failed"
    except (httpx.HTTPError,ValueError,AttributeError):
        return "uncertain"

@router.post("/admin/broadcasts/test")
def test_delivery(data:TestMessage,user=Depends(admin_budget),conn=Depends(connection)):
    if not sending_enabled(): raise HTTPException(403,"Production delivery only")
    body,button=checked_content(data)
    custom=normalize_photo(data.custom_photo)
    recipient=conn.execute("SELECT telegram_id FROM users WHERE id=%s",(user,)).fetchone()
    if not recipient: raise HTTPException(403,"Admin access denied")
    reserve_auth("admin:broadcast:test:"+str(user),conn,1)
    with httpx.Client(timeout=3,follow_redirects=False) as client:
        status=deliver_content(client,os.environ["TELEGRAM_BOT_TOKEN"],recipient["telegram_id"],body,data.photo,button,test=True,custom=custom,rich=data.rich,button_style=data.button_style)
    return {"status":status}

def claim_recipient(conn,campaign):
    # Serialize cancellation with new claims.
    state=conn.execute("SELECT cancelled_at,scheduled_at>now() AS future FROM admin_broadcasts WHERE id=%s FOR UPDATE",(campaign,)).fetchone()
    if not state or state["cancelled_at"] or state["future"]:
        conn.commit()
        return None
    row=conn.execute("""UPDATE admin_broadcast_recipients SET status='sending',claimed_at=now()
        WHERE (broadcast_id,user_id)=(SELECT broadcast_id,user_id FROM admin_broadcast_recipients
        WHERE broadcast_id=%s AND status='pending' ORDER BY user_id FOR UPDATE SKIP LOCKED LIMIT 1)
        RETURNING user_id""",(campaign,)).fetchone()
    conn.commit()
    return row

def process_batch(conn,campaign,max_jobs=10,seconds=6):
    conn.execute("UPDATE admin_broadcast_recipients SET status='uncertain' WHERE broadcast_id=%s AND status='sending' AND claimed_at<now()-interval '5 minutes'",(campaign,))
    conn.commit()
    deadline=time.monotonic()+seconds
    processed=0
    uncertain=False
    with httpx.Client(timeout=3,follow_redirects=False) as client:
        for _ in range(max_jobs):
            if time.monotonic()>=deadline: break
            row=claim_recipient(conn,campaign)
            if not row: break
            recipient=conn.execute("""SELECT u.telegram_id,b.body,b.photo,b.button,b.custom_photo,b.rich,b.button_style FROM users u JOIN admin_broadcasts b ON b.id=%s
                WHERE u.id=%s AND b.cancelled_at IS NULL AND u.broadcast_opted_in_at IS NOT NULL AND u.broadcast_opted_out_at IS NULL AND u.broadcast_opted_in_at<=b.created_at""",(campaign,row["user_id"])).fetchone()
            status=deliver_content(client,os.environ["TELEGRAM_BOT_TOKEN"],recipient["telegram_id"],recipient["body"],recipient["photo"],recipient["button"],custom=recipient["custom_photo"],rich=recipient["rich"],button_style=recipient["button_style"]) if recipient else "skipped"
            conn.execute("UPDATE admin_broadcast_recipients SET status=%s WHERE broadcast_id=%s AND user_id=%s AND status='sending'",(status,campaign,row["user_id"]))
            conn.commit()
            processed+=1
            if status=="uncertain":
                uncertain=True
                break
    return {"processed":processed,"uncertain":uncertain}

@router.post("/admin/broadcasts/{campaign}/send")
def send_batch(campaign:UUID,user=Depends(admin_budget),conn=Depends(connection)):
    if not sending_enabled(): raise HTTPException(403,"Production delivery only")
    reserve_auth("admin:broadcast:send",conn,6)
    state=summary(conn,campaign)
    if state["cancelled_at"] or (state["scheduled_at"] and state["scheduled_at"]>datetime.now(timezone.utc)):
        raise HTTPException(409,"Campaign cancelled or not due")
    process_batch(conn,campaign)
    return summary(conn,campaign)

@router.post("/admin/broadcasts/{campaign}/cancel")
def cancel_campaign(campaign:UUID,user=Depends(admin_budget),conn=Depends(connection)):
    row=conn.execute("SELECT cancelled_at FROM admin_broadcasts WHERE id=%s FOR UPDATE",(campaign,)).fetchone()
    if not row: raise HTTPException(404,"Campaign not found")
    if row["cancelled_at"] is None:
        if not conn.execute("SELECT 1 FROM admin_broadcast_recipients WHERE broadcast_id=%s AND status IN ('pending','sending') LIMIT 1",(campaign,)).fetchone():
            raise HTTPException(409,"Campaign already finished")
        conn.execute("UPDATE admin_broadcasts SET cancelled_at=now() WHERE id=%s",(campaign,))
        conn.execute("UPDATE admin_broadcast_recipients SET status='skipped' WHERE broadcast_id=%s AND status='pending'",(campaign,))
    conn.commit()
    return summary(conn,campaign)

def run_scheduled(max_jobs=60,seconds=40):
    if not sending_enabled():
        return {"enabled":False,"processed":0}
    processed=0
    deadline=time.monotonic()+seconds
    with sync_connection() as conn:
        # Manual drafts remain untouched.
        conn.execute("""UPDATE admin_broadcast_recipients r SET status='uncertain'
            FROM admin_broadcasts b WHERE b.id=r.broadcast_id AND b.scheduled_at IS NOT NULL
            AND b.scheduled_at<=now() AND r.status='sending' AND r.claimed_at<now()-interval '5 minutes'""")
        conn.commit()
        due=conn.execute("""SELECT b.id FROM admin_broadcasts b WHERE b.scheduled_at<=now()
            AND b.cancelled_at IS NULL AND EXISTS(SELECT 1 FROM admin_broadcast_recipients r
            WHERE r.broadcast_id=b.id AND r.status='pending') ORDER BY b.scheduled_at,b.id LIMIT 20""").fetchall()
        for row in due:
            remaining=deadline-time.monotonic()
            if remaining<=0 or processed>=max_jobs: break
            result=process_batch(conn,row["id"],max_jobs=max_jobs-processed,seconds=remaining)
            processed+=result["processed"]
            if result["uncertain"]: break
    return {"enabled":True,"processed":processed}
