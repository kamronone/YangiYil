"""Explicitly enabled, single-run notification worker. No automatic retries of ambiguous deliveries."""
import os
import time
import httpx
from backend.db import connection
from backend.notifications import allowed,message

ENQUEUE=[
"""INSERT INTO notification_outbox(user_id,kind,event_key)
 SELECT t.owner_user_id,\'friends\',r.id::text FROM friend_results r JOIN friend_trees t ON t.id=r.tree_id
 JOIN notification_preferences p ON p.user_id=t.owner_user_id
 WHERE t.theme='gifts' AND r.participant_user_id IS NOT NULL AND r.participant_user_id<>t.owner_user_id
 AND p.enabled AND p.friends AND r.created_at>=p.updated_at AND r.created_at>=now()-interval \'24 hours\'
 ON CONFLICT DO NOTHING""",
"""INSERT INTO notification_outbox(user_id,kind,event_key)
 SELECT m.user_id,'santa',g.id::text FROM santa_groups g JOIN santa_members m ON m.group_id=g.id
 JOIN notification_preferences p ON p.user_id=m.user_id
 WHERE g.drawn_at IS NOT NULL AND p.enabled AND p.santa AND g.drawn_at>=p.updated_at
 ON CONFLICT DO NOTHING""",
"""INSERT INTO notification_outbox(user_id,kind,event_key)
 SELECT DISTINCT m.user_id,'gift','2026-12-29' FROM santa_members m JOIN santa_groups g ON g.id=m.group_id
 JOIN notification_preferences p ON p.user_id=m.user_id
 WHERE g.drawn_at IS NOT NULL AND p.enabled AND p.santa
 AND (now() AT TIME ZONE 'Asia/Tashkent')::date BETWEEN DATE '2026-12-29' AND DATE '2026-12-31'
 ON CONFLICT DO NOTHING""",
"""INSERT INTO notification_outbox(user_id,kind,event_key)
 SELECT c.user_id,'capsule',c.id::text FROM capsules c JOIN notification_preferences p ON p.user_id=c.user_id
 WHERE p.enabled AND p.capsule AND c.open_on=(now() AT TIME ZONE 'Asia/Tashkent')::date
 ON CONFLICT DO NOTHING""",
"""INSERT INTO notification_outbox(user_id,kind,event_key)
 SELECT p.user_id,'advent',(now() AT TIME ZONE 'Asia/Tashkent')::date::text FROM notification_preferences p
 WHERE p.enabled AND p.advent AND (now() AT TIME ZONE 'Asia/Tashkent')::date BETWEEN DATE '2026-12-01' AND DATE '2026-12-31'
 AND NOT EXISTS(SELECT 1 FROM advent_openings a WHERE a.user_id=p.user_id AND a.day=extract(day FROM now() AT TIME ZONE 'Asia/Tashkent'))
 ON CONFLICT DO NOTHING"""
]
def enqueue(conn):
    for sql in ENQUEUE:
        conn.execute(sql)
    conn.commit()

def claim(conn):
    row=conn.execute("""UPDATE notification_outbox SET status='sending',due_at=now() WHERE id=(
      SELECT id FROM notification_outbox WHERE status='pending' AND due_at<=now()
      ORDER BY due_at,id FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING id,user_id,kind,event_key""").fetchone()
    conn.commit()
    return row

def finish(conn,row,status):
    conn.execute("UPDATE notification_outbox SET status=%s,finished_at=now() WHERE id=%s AND status='sending'",(status,row["id"]))
    conn.commit()

def deliver(client,token,chat_id,text):
    try:
        response=client.post("https://api.telegram.org/bot"+token+"/sendMessage",json={"chat_id":chat_id,"text":text,"disable_web_page_preview":True})
        if response.status_code>=500 or response.status_code==429:
            return "uncertain"
        if response.status_code!=200:
            return "failed"
        return "sent" if response.json().get("ok") is True else "failed"
    except (httpx.HTTPError,ValueError,AttributeError):
        return "uncertain"

def recover_stalled(conn):
    # An interrupted send may have reached Telegram. Never resend automatically.
    conn.execute("""UPDATE notification_outbox SET status='uncertain',finished_at=now()
        WHERE status='sending' AND due_at<now()-interval '10 minutes'""")
    conn.commit()

def run_once(max_jobs=20,seconds=40):
    if os.environ.get("NOTIFICATIONS_ENABLED")!="true":
        return {"enabled":False,"processed":0}
    # Preview never scans/enqueues/sends notifications to copied or real accounts.
    if os.environ.get("VERCEL_ENV")!="production":
        return {"enabled":True,"processed":0,"mode":"test_only"}
    token=os.environ.get("TELEGRAM_BOT_TOKEN")
    if not token:
        raise RuntimeError("Telegram bot not configured")
    processed=0
    deadline=time.monotonic()+seconds
    for conn in connection():
        # Transaction-level queue claims already prevent duplicate sends. Recover abandoned claims.
        recover_stalled(conn)
        enqueue(conn)
        with httpx.Client(timeout=8,follow_redirects=False) as client:
            for _ in range(max_jobs):
                if time.monotonic()>=deadline: break
                row=claim(conn)
                if row is None: break
                p=conn.execute("""SELECT p.enabled,p.santa,p.capsule,p.advent,p.friends,p.lang,u.telegram_id
                    FROM notification_preferences p JOIN users u ON u.id=p.user_id WHERE p.user_id=%s""",(row["user_id"],)).fetchone()
                eligible=allowed(p,row["kind"])
                if eligible and row["kind"]=="friends":
                    eligible=bool(conn.execute("""SELECT 1 FROM friend_results r JOIN friend_trees t ON t.id=r.tree_id
                        JOIN notification_preferences p ON p.user_id=t.owner_user_id
                        WHERE r.id::text=%s AND t.owner_user_id=%s AND t.theme='gifts' AND r.participant_user_id IS NOT NULL
                        AND p.enabled AND p.friends AND r.created_at>=p.updated_at AND r.created_at>=now()-interval '24 hours'""",
                        (row["event_key"],row["user_id"])).fetchone())
                if eligible and row["kind"]=="advent":
                    eligible=bool(conn.execute("""SELECT 1 WHERE %s=(now() AT TIME ZONE 'Asia/Tashkent')::date::text
                        AND NOT EXISTS(SELECT 1 FROM advent_openings WHERE user_id=%s
                        AND day=extract(day FROM now() AT TIME ZONE 'Asia/Tashkent'))""",
                        (row["event_key"],row["user_id"])).fetchone())
                if eligible and row["kind"]=="capsule":
                    eligible=bool(conn.execute("""SELECT 1 FROM capsules WHERE id::text=%s AND user_id=%s
                        AND open_on<=(now() AT TIME ZONE 'Asia/Tashkent')::date""",
                        (row["event_key"],row["user_id"])).fetchone())
                if eligible and row["kind"]=="santa":
                    eligible=bool(conn.execute("""SELECT 1 FROM santa_groups g JOIN santa_members m ON m.group_id=g.id
                        WHERE g.id::text=%s AND m.user_id=%s AND g.drawn_at IS NOT NULL""",
                        (row["event_key"],row["user_id"])).fetchone())
                if eligible and row["kind"]=="gift":
                    eligible=bool(conn.execute("""SELECT 1 FROM santa_groups g JOIN santa_members m ON m.group_id=g.id
                        WHERE m.user_id=%s AND g.drawn_at IS NOT NULL
                        AND (now() AT TIME ZONE 'Asia/Tashkent')::date BETWEEN DATE '2026-12-29' AND DATE '2026-12-31'
                        LIMIT 1""",(row["user_id"],)).fetchone())
                status=deliver(client,token,p["telegram_id"],message(p["lang"],row["kind"])) if eligible and p["telegram_id"] else "skipped"
                finish(conn,row,status)
                processed+=1
    return {"enabled":True,"processed":processed}

if __name__=="__main__":
    print(run_once())
