"""Admin-only aggregates and minimal Telegram profile directory."""
import os
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from backend.auth import current_user,recent_user
from backend.db import connection
from backend.security import reserve_auth

router=APIRouter(prefix="/api/admin")

def admin_ids(raw:str)->set[int]:
    if not raw.strip():
        return set()
    try:
        values=[int(v.strip()) for v in raw.split(",")]
        if any(not 0<v<2**63 for v in values):
            return set()
        return set(values)
    except ValueError:
        return set()

def require_admin(user=Depends(recent_user),conn=Depends(connection)):
    ids=admin_ids(os.environ.get("ADMIN_TELEGRAM_IDS",""))
    if not ids:
        raise HTTPException(403,"Admin access denied")
    row=conn.execute("SELECT telegram_id FROM users WHERE id=%s",(user,)).fetchone()
    if row is None or row["telegram_id"] not in ids:
        raise HTTPException(403,"Admin access denied")
    return user

def admin_budget(user=Depends(require_admin),conn=Depends(connection)):
    reserve_auth("admin:read:"+str(user),conn,30)
    return user

@router.get("/access")
def access(user=Depends(require_admin)):
    return {"allowed":True}

@router.get("/overview")
def overview(user=Depends(admin_budget),conn=Depends(connection)):
    counts=conn.execute("""SELECT
      (SELECT count(*) FROM users) AS users,
      (SELECT count(*) FROM users WHERE created_at>=now()-interval '24 hours') AS registrations_24h,
      (SELECT count(DISTINCT user_id) FROM sessions WHERE expires_at>now()) AS users_with_sessions,
      (SELECT count(*) FROM santa_groups) AS groups,
      (SELECT count(*) FROM santa_groups WHERE drawn_at IS NOT NULL) AS drawn_groups,
      (SELECT count(*) FROM wishes) AS wishes,
      (SELECT count(*) FROM capsules) AS capsules,
      (SELECT count(*) FROM capsules WHERE open_on<=(now() AT TIME ZONE 'Asia/Tashkent')::date) AS available_capsules,
      (SELECT count(*) FROM advent_openings) AS advent_openings,
      (SELECT count(*) FROM notification_preferences WHERE enabled) AS opted_in,
      (SELECT count(*) FROM passkeys) AS passkeys,
      (SELECT count(*) FROM friend_trees WHERE owner_user_id IS NOT NULL) AS friend_trees,
      (SELECT count(*) FROM friend_results WHERE participant_user_id IS NOT NULL) AS friend_results""").fetchone()
    quiz=conn.execute("""SELECT
      count(*) FILTER (WHERE r.gift_choice IS NULL) AS quiz_completed,
      count(*) FILTER (WHERE r.gift_choice IS NOT NULL) AS gift_votes,
      count(*) FILTER (WHERE r.gift_choice IS NULL AND greatest(r.score,coalesce(q.score,r.score))=10) AS perfect_scores,
      count(*) FILTER (WHERE r.gift_choice IS NULL AND q.score IS NOT NULL) AS completed_retries,
      count(*) FILTER (WHERE r.gift_choice IS NULL AND q.score>r.score) AS improved_retries,
      round(avg(greatest(r.score,coalesce(q.score,r.score))) FILTER (WHERE r.gift_choice IS NULL),2)::float8 AS average_score
      FROM friend_results r LEFT JOIN friend_quiz_retries q ON q.result_id=r.id
      WHERE r.participant_user_id IS NOT NULL""").fetchone()
    rows=conn.execute("SELECT status,count(*) AS total FROM notification_outbox GROUP BY status").fetchall()
    notifications={k:0 for k in ("pending","sending","sent","failed","uncertain","skipped")}
    notifications.update({r["status"]:r["total"] for r in rows})
    return {"counts":counts,"quiz":quiz,"notifications":notifications,"database":"ok","notifications_enabled":os.environ.get("NOTIFICATIONS_ENABLED")=="true","generated_at":datetime.now(timezone.utc)}

@router.get("/registrations")
def registrations(user=Depends(admin_budget),conn=Depends(connection)):
    rows=conn.execute("""WITH days AS (
      SELECT generate_series((now() AT TIME ZONE 'Asia/Tashkent')::date-6,
        (now() AT TIME ZONE 'Asia/Tashkent')::date,interval '1 day')::date AS day
    ), totals AS (
      SELECT (created_at AT TIME ZONE 'Asia/Tashkent')::date AS day,count(*) AS total
      FROM users WHERE created_at>=((date_trunc('day',now() AT TIME ZONE 'Asia/Tashkent')-interval '6 days') AT TIME ZONE 'Asia/Tashkent')
      GROUP BY 1
    ) SELECT days.day,coalesce(totals.total,0) AS total FROM days LEFT JOIN totals USING(day) ORDER BY days.day""").fetchall()
    return {"days":rows}

@router.get("/users")
def users(q: str=Query("",max_length=100),offset: int=Query(0,ge=0,le=1000000),user=Depends(admin_budget),conn=Depends(connection)):
    query=q.strip().removeprefix("@").lower()
    rows=conn.execute("""SELECT id,display_name,telegram_username,created_at,
        (broadcast_opted_in_at IS NOT NULL AND broadcast_opted_out_at IS NULL) AS subscribed
        FROM users WHERE %s='' OR strpos(lower(coalesce(telegram_username,'')),%s)>0
        OR strpos(lower(display_name),%s)>0
        ORDER BY created_at DESC,id DESC LIMIT 26 OFFSET %s""",(query,query,query,offset)).fetchall()
    return {"users":rows[:25],"has_more":len(rows)>25}
