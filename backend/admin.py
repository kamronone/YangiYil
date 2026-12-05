"""Admin-only aggregates and minimal Telegram profile directory."""
import os
from typing import Literal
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


@router.get("/analytics")
def analytics(days:Literal["7","30"]="7",user=Depends(admin_budget),conn=Depends(connection)):
    # Count existing saved actions, not page views, visits or online presence.
    # No event logging, identity payloads, message content or answer data.
    period=int(days)
    activity=conn.execute("""WITH bounds AS (
        SELECT (now() AT TIME ZONE 'Asia/Tashkent')::date AS today
    ), limits AS (
        SELECT today,today-(%s-1) AS first_day,
        ((today-(%s-1))::timestamp AT TIME ZONE 'Asia/Tashkent') AS start_at,
        ((today+1)::timestamp AT TIME ZONE 'Asia/Tashkent') AS end_at FROM bounds
    ), events AS (
        SELECT owner_user_id AS uid,created_at,'trees' AS kind FROM friend_trees,limits
        WHERE owner_user_id IS NOT NULL AND created_at>=start_at AND created_at<end_at
        UNION ALL SELECT participant_user_id,created_at,'results' FROM friend_results,limits
        WHERE participant_user_id IS NOT NULL AND created_at>=start_at AND created_at<end_at
        UNION ALL SELECT user_id,created_at,'wishes' FROM wishes,limits WHERE created_at>=start_at AND created_at<end_at
        UNION ALL SELECT user_id,created_at,'capsules' FROM capsules,limits WHERE created_at>=start_at AND created_at<end_at
        UNION ALL SELECT owner_id,created_at,'groups' FROM santa_groups,limits WHERE created_at>=start_at AND created_at<end_at
    ), daily AS (
        SELECT (created_at AT TIME ZONE 'Asia/Tashkent')::date AS day,count(*) AS actions,count(DISTINCT uid) AS active
        FROM events GROUP BY 1
    ), registrations AS (
        SELECT (created_at AT TIME ZONE 'Asia/Tashkent')::date AS day,count(*) AS registered
        FROM users,limits WHERE created_at>=start_at AND created_at<end_at GROUP BY 1
    ), calendar AS (
        SELECT generate_series(first_day,today,interval '1 day')::date AS day FROM limits
    ) SELECT
        (SELECT count(DISTINCT uid) FROM events) AS active_users,
        (SELECT count(*) FROM events) AS actions,
        (SELECT coalesce(sum(registered),0)::bigint FROM registrations) AS registered,
        (SELECT jsonb_build_object('trees',count(*) FILTER(WHERE kind='trees'),
         'results',count(*) FILTER(WHERE kind='results'),'wishes',count(*) FILTER(WHERE kind='wishes'),
         'capsules',count(*) FILTER(WHERE kind='capsules'),'groups',count(*) FILTER(WHERE kind='groups')) FROM events) AS features,
        (SELECT jsonb_agg(jsonb_build_object('day',c.day,'active',coalesce(d.active,0),
           'actions',coalesce(d.actions,0),'registered',coalesce(r.registered,0)) ORDER BY c.day)
         FROM calendar c LEFT JOIN daily d USING(day) LEFT JOIN registrations r USING(day)) AS days""",(period,period)).fetchone()
    audience=conn.execute("""SELECT count(*) AS users,
        count(*) FILTER(WHERE broadcast_opted_in_at IS NOT NULL AND broadcast_opted_out_at IS NULL) AS eligible,
        count(*) FILTER(WHERE broadcast_opted_out_at IS NOT NULL) AS opted_out FROM users""").fetchone()
    campaigns=conn.execute("""SELECT count(*) AS total,
        count(*) FILTER(WHERE cancelled_at IS NOT NULL) AS cancelled,
        count(*) FILTER(WHERE scheduled_at IS NOT NULL AND cancelled_at IS NULL
          AND EXISTS(SELECT 1 FROM admin_broadcast_recipients r WHERE r.broadcast_id=b.id AND r.status IN ('pending','sending'))) AS scheduled
        FROM admin_broadcasts b""").fetchone()
    delivery=dict.fromkeys(("pending","sending","sent","failed","uncertain","skipped"),0)
    delivery.update({r["status"]:r["total"] for r in conn.execute("SELECT status,count(*) AS total FROM admin_broadcast_recipients GROUP BY status").fetchall()})
    return {"period":period,"activity":activity,"audience":audience,"campaigns":campaigns,"delivery":delivery,
        "generated_at":datetime.now(timezone.utc)}


@router.get("/growth")
def growth(days:Literal["7","30"]="7",user=Depends(admin_budget),conn=Depends(connection)):
    ready=conn.execute("SELECT to_regclass('public.daily_activity') IS NOT NULL AS ready").fetchone()
    if not ready or not ready["ready"]:
        return {"available":False,"period":int(days)}
    row=conn.execute("""WITH bounds AS (
        SELECT (now() AT TIME ZONE 'Asia/Tashkent')::date AS today
    ), dates AS (
        SELECT today,today-(%s-1) AS first_day FROM bounds
    ), observed AS (
        SELECT day,user_id,kind FROM daily_activity,dates WHERE day BETWEEN first_day AND today
    ), visits AS (
        SELECT DISTINCT day,user_id FROM observed WHERE kind LIKE 'section:%%'
    ), per_user AS (
        SELECT user_id,count(*) AS days FROM visits GROUP BY user_id
    ), invites AS (
        SELECT DISTINCT user_id FROM observed
        WHERE kind IN ('source:friend_invite','source:santa_invite','source:shared_invite')
    ), quiz_invites AS (
        SELECT DISTINCT user_id FROM observed WHERE kind='source:friend_invite'
    ), quiz_players AS (
        SELECT DISTINCT r.participant_user_id AS user_id FROM friend_results r
        JOIN friend_trees t ON t.id=r.tree_id CROSS JOIN dates
        WHERE r.participant_user_id IS NOT NULL AND t.theme<>'gifts'
        AND (r.created_at AT TIME ZONE 'Asia/Tashkent')::date BETWEEN first_day AND today
    ), sections AS (
        SELECT substring(kind from 9) AS name,count(DISTINCT user_id)::int AS total
        FROM observed WHERE kind LIKE 'section:%%' GROUP BY kind
    ), sources AS (
        SELECT substring(kind from 8) AS name,count(DISTINCT user_id)::int AS total
        FROM observed WHERE kind LIKE 'source:%%' GROUP BY kind
    ), daily AS (
        SELECT day,count(*)::int AS total FROM visits GROUP BY day
    ), calendar AS (
        SELECT generate_series(first_day,today,interval '1 day')::date AS day FROM dates
    ) SELECT
        (SELECT count(*)::int FROM per_user) AS visitors,
        (SELECT count(*)::int FROM per_user WHERE days>=2) AS returning,
        (SELECT count(*)::int FROM invites) AS invited,
        (SELECT count(*)::int FROM quiz_invites) AS quiz_invited,
        (SELECT count(*)::int FROM quiz_invites JOIN quiz_players USING(user_id)) AS quiz_invited_completed,
        (SELECT count(*)::int FROM per_user p JOIN users u ON u.id=p.user_id CROSS JOIN dates
          WHERE (u.created_at AT TIME ZONE 'Asia/Tashkent')::date BETWEEN first_day AND today) AS new_visitors,
        (SELECT min(day) FROM daily_activity) AS observed_from,
        COALESCE((SELECT jsonb_object_agg(name,total) FROM sections),'{}'::jsonb) AS sections,
        COALESCE((SELECT jsonb_object_agg(name,total) FROM sources),'{}'::jsonb) AS sources,
        (SELECT jsonb_agg(jsonb_build_object('day',c.day,'total',coalesce(d.total,0)) ORDER BY c.day)
         FROM calendar c LEFT JOIN daily d USING(day)) AS daily
    """,(int(days),)).fetchone()
    return {"available":True,"period":int(days),**row}
