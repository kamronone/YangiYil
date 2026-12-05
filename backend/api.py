import os
import secrets
import hmac
from datetime import date
from typing import Literal
from uuid import UUID, uuid5, NAMESPACE_URL
from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from backend.auth import current_user,digest,account_budget
from backend.db import connection
from backend.domain import draw_santa,tashkent_date,capsule_can_open,advent_can_open

router=APIRouter(prefix="/api",dependencies=[Depends(account_budget)])

class Text(BaseModel):
    body: str = Field(min_length=1,max_length=200)
    request_id: UUID | None = None

class LegacyWish(BaseModel):
    body: str = Field(min_length=1,max_length=200)
    occurrence: int = Field(ge=0,le=100000)

class WishImport(BaseModel):
    items: list[LegacyWish] = Field(min_length=1,max_length=20)

def wish_key(user,kind,value):
    return uuid5(NAMESPACE_URL,f"yangiyil:wishes:{user}:{kind}:{value}")

def lock_wishes(conn,user):
    if conn.execute("SELECT id FROM users WHERE id=%s FOR UPDATE",(user,)).fetchone() is None:
        raise HTTPException(401,"Authentication required")

def insert_wish(conn,user,body,wish_id=None):
    if wish_id is not None:
        existing=conn.execute("SELECT id,body,created_at FROM wishes WHERE id=%s AND user_id=%s",(wish_id,user)).fetchone()
        if existing is not None:
            if existing["body"]!=body:
                raise HTTPException(409,"Wish request already used")
            return existing
    count=conn.execute("SELECT count(*) AS n FROM wishes WHERE user_id=%s",(user,)).fetchone()["n"]
    if count>=200:
        raise HTTPException(409,"Wish limit reached")
    if wish_id is None:
        return conn.execute("INSERT INTO wishes(user_id,body) VALUES (%s,%s) RETURNING id,body,created_at",(user,body)).fetchone()
    return conn.execute("INSERT INTO wishes(id,user_id,body) VALUES (%s,%s,%s) RETURNING id,body,created_at",(wish_id,user,body)).fetchone()

class Letter(BaseModel):
    letter: str = Field(min_length=1,max_length=4000)
    open_on: date
    request_id: UUID | None = None

class LegacyLetter(BaseModel):
    letter: str = Field(min_length=1,max_length=4000)
    open_on: date
    occurrence: int = Field(ge=0,le=100000)

class Group(BaseModel):
    name: str = Field(min_length=1,max_length=80)
    budget: int = Field(ge=0,le=1000000000)

class Wishlist(BaseModel):
    wishlist: str = Field(max_length=500)

class Invite(BaseModel):
    token: str = Field(min_length=32,max_length=128)

def clean(value: str) -> str:
    value=value.strip()
    if not value:
        raise HTTPException(422,"Text cannot be empty")
    return value

def cipher():
    try:
        return Fernet(os.environ["CAPSULE_ENCRYPTION_KEY"].encode())
    except (ValueError,KeyError,TypeError):
        raise HTTPException(503,"Capsule encryption not configured") from None

def capsule_encryption_ready():
    try:
        cipher()
        return True
    except HTTPException:
        return False


@router.get("/awards/summary")
def awards_summary(user=Depends(current_user),conn=Depends(connection)):
    # Only the account's aggregate progress is needed by the achievement screen.
    return conn.execute("""
        SELECT
            LEAST((SELECT count(*) FROM wishes WHERE user_id=%s),200)::int AS wish_count,
            (SELECT count(*) FROM santa_members WHERE user_id=%s)::int AS santa_count,
            LEAST((SELECT count(*) FROM capsules WHERE user_id=%s),200)::int AS capsule_count,
            ARRAY(SELECT day FROM advent_openings WHERE user_id=%s ORDER BY day) AS opened
    """,(user,user,user,user)).fetchone()

@router.get("/awards/collection")
def collection_summary(user=Depends(current_user),conn=Depends(connection)):
    # Account-scoped counts only, no private content or other user identifiers.
    return conn.execute("""
        SELECT
          (SELECT count(*) FROM wishes WHERE user_id=%s)::int AS wishes,
          (SELECT count(*) FROM advent_openings WHERE user_id=%s)::int AS days,
          (SELECT count(*) FROM friend_results r JOIN friend_trees t ON t.id=r.tree_id
            WHERE r.participant_user_id=%s AND t.theme<>'gifts')::int AS quizzes,
          COALESCE((SELECT max(GREATEST(r.score,COALESCE(q.score,r.score)))
            FROM friend_results r JOIN friend_trees t ON t.id=r.tree_id
            LEFT JOIN friend_quiz_retries q ON q.result_id=r.id
            WHERE r.participant_user_id=%s AND t.theme<>'gifts'),0)::int AS best,
          (SELECT count(*) FROM santa_members WHERE user_id=%s)::int AS santa,
          (SELECT count(*) FROM capsules WHERE user_id=%s)::int AS capsules
    """,(user,user,user,user,user,user)).fetchone()

@router.get("/wishes")
def wishes(user=Depends(current_user),conn=Depends(connection)):
    return conn.execute("SELECT id,body,created_at FROM wishes WHERE user_id=%s ORDER BY created_at DESC,id DESC LIMIT 200",(user,)).fetchall()

@router.post("/wishes",status_code=201)
def add_wish(data:Text,user=Depends(current_user),conn=Depends(connection)):
    lock_wishes(conn,user)
    key=wish_key(user,"request",data.request_id) if data.request_id else None
    row=insert_wish(conn,user,clean(data.body),key)
    conn.commit()
    return row

@router.post("/wishes/import")
def import_wishes(data:WishImport,user=Depends(current_user),conn=Depends(connection)):
    lock_wishes(conn,user)
    items=[(clean(item.body),item.occurrence) for item in data.items]
    for body,occurrence in items:
        insert_wish(conn,user,body,wish_key(user,"legacy",str(occurrence)+":"+body))
    conn.commit()
    return {"processed":len(items)}

@router.delete("/wishes/{wish_id}",status_code=204)
def delete_wish(wish_id:UUID,user=Depends(current_user),conn=Depends(connection)):
    lock_wishes(conn,user)
    if not conn.execute("DELETE FROM wishes WHERE id=%s AND user_id=%s",(wish_id,user)).rowcount:
        raise HTTPException(404,"Not found")
    conn.commit()

def capsule_rows(conn,user,today):
    rows=conn.execute("SELECT id,open_on,created_at FROM capsules WHERE user_id=%s ORDER BY created_at DESC,id DESC LIMIT 200",(user,)).fetchall()
    return [{**row,"can_open":row["open_on"]<=today} for row in rows]

def capsule_key(user,kind,value):
    return uuid5(NAMESPACE_URL,f"yangiyil:capsule:{user}:{kind}:{value}")

def legacy_capsule_key(user,open_on,body,occurrence):
    # Do not embed a guessable plaintext-derived fingerprint in the public ID.
    cipher()
    key=os.environ["CAPSULE_ENCRYPTION_KEY"].encode()
    fingerprint=hmac.new(key,f"{open_on.isoformat()}:{occurrence}:{body}".encode(),"sha256").hexdigest()
    return capsule_key(user,"legacy",fingerprint)

def store_capsule(conn,user,body,open_on,ident=None,legacy=False):
    lock_wishes(conn,user)
    encryption=cipher()
    if ident is not None:
        existing=conn.execute("SELECT id,open_on,created_at,ciphertext FROM capsules WHERE id=%s AND user_id=%s",(ident,user)).fetchone()
        if existing:
            try:
                matches=hmac.compare_digest(encryption.decrypt(bytes(existing["ciphertext"])),body.encode())
            except InvalidToken:
                raise HTTPException(503,"Capsule unavailable") from None
            if not matches or existing["open_on"]!=open_on:
                raise HTTPException(409,"Capsule request already used")
            return {k:existing[k] for k in ("id","open_on","created_at")}
    if not legacy and open_on<=tashkent_date():
        raise HTTPException(422,"Opening date must be in the future")
    if conn.execute("SELECT count(*) AS n FROM capsules WHERE user_id=%s",(user,)).fetchone()["n"]>=200:
        raise HTTPException(409,"Capsule limit reached")
    payload=encryption.encrypt(body.encode())
    if ident is None:
        return conn.execute("INSERT INTO capsules(user_id,open_on,ciphertext) VALUES (%s,%s,%s) RETURNING id,open_on,created_at",(user,open_on,payload)).fetchone()
    return conn.execute("INSERT INTO capsules(id,user_id,open_on,ciphertext) VALUES (%s,%s,%s,%s) RETURNING id,open_on,created_at",(ident,user,open_on,payload)).fetchone()

@router.get("/capsules")
def capsules(user=Depends(current_user),conn=Depends(connection)):
    return capsule_rows(conn,user,tashkent_date())

@router.get("/capsules/snapshot")
def capsule_snapshot(user=Depends(current_user),conn=Depends(connection)):
    today=tashkent_date()
    return {"today":today.isoformat(),"items":capsule_rows(conn,user,today),"encryption_ready":capsule_encryption_ready()}

@router.post("/capsules",status_code=201)
def seal(data:Letter,user=Depends(current_user),conn=Depends(connection)):
    ident=capsule_key(user,"request",data.request_id) if data.request_id else None
    row=store_capsule(conn,user,clean(data.letter),data.open_on,ident)
    conn.commit()
    return {**row,"can_open":capsule_can_open(row["open_on"])}

@router.post("/capsules/import")
def import_capsule(data:LegacyLetter,user=Depends(current_user),conn=Depends(connection)):
    body=clean(data.letter)
    ident=legacy_capsule_key(user,data.open_on,body,data.occurrence)
    row=store_capsule(conn,user,body,data.open_on,ident,legacy=True)
    conn.commit()
    return {**row,"can_open":capsule_can_open(row["open_on"])}

@router.get("/capsules/{capsule_id}")
def open_capsule(capsule_id:UUID,user=Depends(current_user),conn=Depends(connection)):
    row=conn.execute("SELECT open_on,ciphertext FROM capsules WHERE id=%s AND user_id=%s",(capsule_id,user)).fetchone()
    if row is None:
        raise HTTPException(404,"Not found")
    if not capsule_can_open(row["open_on"]):
        raise HTTPException(403,"Capsule is sealed")
    try:
        letter=cipher().decrypt(bytes(row["ciphertext"])).decode()
    except (InvalidToken,UnicodeDecodeError):
        raise HTTPException(503,"Capsule unavailable") from None
    return {"letter":letter}

def ensure_membership_capacity(conn,user):
    if conn.execute("SELECT count(*) AS n FROM santa_members WHERE user_id=%s",(user,)).fetchone()["n"]>=50:
        raise HTTPException(409,"Group membership limit reached")

@router.post("/santa/groups",status_code=201)
def create_group(data:Group,user=Depends(current_user),conn=Depends(connection)):
    lock_wishes(conn,user)
    if conn.execute("SELECT count(*) AS n FROM santa_groups WHERE owner_id=%s",(user,)).fetchone()["n"]>=20:
        raise HTTPException(409,"Group ownership limit reached")
    ensure_membership_capacity(conn,user)
    token=secrets.token_urlsafe(32)
    row=conn.execute("INSERT INTO santa_groups(owner_id,name,budget,invite_hash) VALUES (%s,%s,%s,%s) RETURNING id,name,budget",(user,clean(data.name),data.budget,digest(token))).fetchone()
    conn.execute("INSERT INTO santa_members(group_id,user_id) VALUES (%s,%s)",(row["id"],user))
    conn.commit()
    return {**row,"invite_token":token}

@router.get("/santa/groups")
def groups(user=Depends(current_user),conn=Depends(connection)):
    return conn.execute("SELECT g.id,g.name,g.budget,g.drawn_at,m.wishlist,(g.owner_id=%s) AS is_owner,(SELECT count(*) FROM santa_members sm WHERE sm.group_id=g.id) AS member_count FROM santa_groups g JOIN santa_members m ON m.group_id=g.id WHERE m.user_id=%s ORDER BY g.created_at DESC",(user,user)).fetchall()

@router.post("/santa/join")
def join(data:Invite,user=Depends(current_user),conn=Depends(connection)):
    lock_wishes(conn,user)
    group=conn.execute("SELECT id,drawn_at FROM santa_groups WHERE invite_hash=%s FOR UPDATE",(digest(data.token),)).fetchone()
    if group is None:
        raise HTTPException(404,"Invalid invitation")
    if conn.execute("SELECT 1 FROM santa_members WHERE group_id=%s AND user_id=%s",(group["id"],user)).fetchone():
        return {"id":group["id"]}
    if group["drawn_at"] is not None:
        raise HTTPException(409,"Draw already completed")
    ensure_membership_capacity(conn,user)
    count=conn.execute("SELECT count(*) AS n FROM santa_members WHERE group_id=%s",(group["id"],)).fetchone()["n"]
    if count>=50:
        raise HTTPException(409,"Group is full")
    conn.execute("INSERT INTO santa_members(group_id,user_id) VALUES (%s,%s) ON CONFLICT DO NOTHING",(group["id"],user))
    conn.commit()
    return {"id":group["id"]}

@router.post("/santa/groups/{group_id}/draw")
def draw(group_id:UUID,user=Depends(current_user),conn=Depends(connection)):
    group=conn.execute("SELECT drawn_at FROM santa_groups WHERE id=%s AND owner_id=%s FOR UPDATE",(group_id,user)).fetchone()
    if group is None:
        raise HTTPException(404,"Not found")
    if group["drawn_at"] is not None:
        return {"drawn":True}
    members=conn.execute("SELECT user_id FROM santa_members WHERE group_id=%s",(group_id,)).fetchall()
    try:
        pairs=draw_santa([str(m["user_id"]) for m in members])
    except ValueError:
        raise HTTPException(422,"Need 2 to 50 participants") from None
    for giver,recipient in pairs.items():
        conn.execute("INSERT INTO santa_assignments(group_id,giver_id,recipient_id) VALUES (%s,%s,%s)",(group_id,UUID(giver),UUID(recipient)))
    conn.execute("UPDATE santa_groups SET drawn_at=now() WHERE id=%s",(group_id,))
    conn.commit()
    return {"drawn":True}

@router.get("/santa/groups/{group_id}/recipient")
def recipient(group_id:UUID,user=Depends(current_user),conn=Depends(connection)):
    row=conn.execute("SELECT u.display_name,m.wishlist FROM santa_assignments a JOIN users u ON u.id=a.recipient_id JOIN santa_members m ON m.group_id=a.group_id AND m.user_id=a.recipient_id WHERE a.group_id=%s AND a.giver_id=%s",(group_id,user)).fetchone()
    if row is None:
        raise HTTPException(404,"Not found")
    return row

class AdventImport(BaseModel):
    days: list[int] = Field(min_length=1,max_length=31)

def advent_snapshot(conn,user):
    today=tashkent_date()
    return {"today":today.isoformat(),"opened":[r["day"] for r in conn.execute("SELECT day FROM advent_openings WHERE user_id=%s ORDER BY day",(user,)).fetchall()]}

@router.get("/advent")
def advent(user=Depends(current_user),conn=Depends(connection)):
    return advent_snapshot(conn,user)

@router.post("/advent/import")
def import_advent(data:AdventImport,user=Depends(current_user),conn=Depends(connection)):
    today=tashkent_date()
    days=sorted(set(data.days))
    if any(not 1<=day<=31 for day in days):
        raise HTTPException(422,"Invalid day")
    if any(date(2026,12,day)>today for day in days):
        raise HTTPException(403,"Day is locked")
    for day in days:
        conn.execute("INSERT INTO advent_openings(user_id,day) VALUES (%s,%s) ON CONFLICT DO NOTHING",(user,day))
    conn.commit()
    return advent_snapshot(conn,user)

@router.post("/advent/{day}")
def open_day(day:int,user=Depends(current_user),conn=Depends(connection)):
    if not 1<=day<=31:
        raise HTTPException(422,"Invalid day")
    if not advent_can_open(day):
        raise HTTPException(403,"Day is locked")
    conn.execute("INSERT INTO advent_openings(user_id,day) VALUES (%s,%s) ON CONFLICT DO NOTHING",(user,day))
    conn.commit()
    return {"day":day,"opened":True,"calendar":advent_snapshot(conn,user)}

@router.put("/santa/groups/{group_id}/wishlist")
def update_wishlist(group_id:UUID,data:Wishlist,user=Depends(current_user),conn=Depends(connection)):
    row=conn.execute("UPDATE santa_members SET wishlist=%s WHERE group_id=%s AND user_id=%s RETURNING user_id",(data.wishlist.strip(),group_id,user)).fetchone()
    if row is None:
        raise HTTPException(404,"Not found")
    conn.commit()
    return {"saved":True}

@router.post("/santa/groups/{group_id}/invite")
def rotate_invite(group_id:UUID,user=Depends(current_user),conn=Depends(connection)):
    token=secrets.token_urlsafe(32)
    row=conn.execute("UPDATE santa_groups SET invite_hash=%s WHERE id=%s AND owner_id=%s AND drawn_at IS NULL RETURNING id",(digest(token),group_id,user)).fetchone()
    if row is None:
        raise HTTPException(404,"Not found")
    conn.commit()
    return {"invite_token":token}


# Minimal first-party daily activity. No raw start parameters, messages or device identifiers.
class DailyVisit(BaseModel):
    section:Literal["home","tree","friends","cards","santa","advent","capsule","games","predictions","shared","awards","more","settings","cloud"]
    source:Literal["direct","friend_invite","santa_invite","shared_invite","section_link","other"]|None=None

@router.post("/activity/visit",status_code=204)
def daily_visit(data:DailyVisit,user=Depends(current_user),conn=Depends(connection)):
    ready=conn.execute("SELECT to_regclass('public.daily_activity') IS NOT NULL AS ready").fetchone()
    if not ready or not ready["ready"]:
        return
    today=tashkent_date()
    conn.execute("""INSERT INTO daily_activity(day,user_id,kind) VALUES (%s,%s,%s)
        ON CONFLICT DO NOTHING""",(today,user,"section:"+data.section))
    if data.source:
        conn.execute("""INSERT INTO daily_activity(day,user_id,kind) VALUES (%s,%s,%s)
            ON CONFLICT DO NOTHING""",(today,user,"source:"+data.source))
    # Retain at most the current and previous 29 dates during ongoing use.
    conn.execute("DELETE FROM daily_activity WHERE day<%s::date-29",(today,))
    conn.commit()
