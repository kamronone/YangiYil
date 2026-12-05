"""Isolated ASGI/PostgreSQL load test. Never points at a deployed API or Neon."""
import asyncio
import json
import math
import os
import secrets
import time
from collections import Counter,defaultdict
from pathlib import Path

import anyio
import httpx
import psycopg

def main():
    assert os.getenv("YANGIYIL_CI_LOAD")=="1", "CI-only load test"
    assert not os.getenv("VERCEL") and not os.getenv("VERCEL_ENV"), "Hosted execution forbidden"
    port=int(os.environ["YANGIYIL_CI_POSTGRES_PORT"])
    assert 1<=port<=65535
    dsn=f"postgresql://yy_ci:yy_ci_local_only@127.0.0.1:{port}/yy_ci"
    for key in ("TELEGRAM_BOT_TOKEN","CRON_SECRET","YANGIYIL_PREVIEW_DATABASE_URL"):
        os.environ.pop(key,None)
    os.environ["DATABASE_URL"]=dsn
    os.environ["FRIEND_AVATARS_ENABLED"]="false"
    from backend.main import app
    from backend.auth import digest
    from backend.db import get_pool, POOL_MAX
    root=Path(__file__).resolve().parents[1]/"migrations"
    stages=(100,250,500)
    fixture={}
    with psycopg.connect(dsn,autocommit=True) as db:
        assert db.execute("SELECT current_database()").fetchone()[0]=="yy_ci"
        assert db.execute("SELECT count(*) FROM information_schema.tables WHERE table_schema='public'").fetchone()[0]==0
        for name in ("001_initial.sql","004_security.sql","005_friends.sql","006_telegram_only.sql","091_friend_avatars.sql","092_friend_game.sql","093_friend_themes.sql","094_friend_quiz_retries.sql","095_admin_broadcasts.sql","096_broadcast_opt_out.sql","097_broadcast_media.sql","098_broadcast_custom_photo.sql","099_broadcast_schedule.sql","100_broadcast_rich.sql"):
            db.execute((root/name).read_text())
        serial=0
        def account():
            nonlocal serial
            serial+=1
            uid=db.execute("INSERT INTO users(telegram_id,display_name) VALUES (%s,'CI load fixture') RETURNING id",(9100000000+serial,)).fetchone()[0]
            token=secrets.token_urlsafe(32)
            db.execute("INSERT INTO sessions(token_hash,user_id,expires_at,telegram_authenticated) VALUES (%s,%s,now()+interval '2 hours',true)",(digest(token),uid))
            return {"Authorization":"Bearer "+token}
        for n in stages:
            # 100 is the actual per-tree participant cap. Split larger waves.
            owners=[account() for _ in range(math.ceil(n/100))]
            fixture[n]=(owners,[account() for _ in range(n)])
    async def run():
        # Bound synchronous DB work, not the number of virtual users.
        anyio.to_thread.current_default_thread_limiter().total_tokens=32
        transport=httpx.ASGITransport(app=app,raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport,base_url="http://ci.local",timeout=None) as client:
            for n in stages:
                owners,players=fixture[n]
                trees=[]
                for h in owners:
                    r=await client.post("/api/friends/trees",headers=h,json={"nickname":"CI owner","answers":[0]*10})
                    assert r.status_code==201, r.status_code
                    trees.append(r.json()["id"])
                timings=defaultdict(list)
                failures=Counter()
                gate=asyncio.Event()
                active=0
                peak=0
                async def request(label,method,path,headers,**kwargs):
                    nonlocal active,peak
                    start=time.perf_counter()
                    active+=1
                    peak=max(peak,active)
                    try:
                        r=await client.request(method,path,headers=headers,**kwargs)
                        if r.status_code!=200:
                            failures[f"{label}:{r.status_code}"]+=1
                            return None
                        return r.json()
                    except Exception as e:
                        failures[f"{label}:{type(e).__name__}"]+=1
                        return None
                    finally:
                        active-=1
                        timings[label].append((time.perf_counter()-start)*1000)
                async def play(i,h):
                    await gate.wait()
                    path="/api/friends/trees/"+trees[i//100]
                    if not await request("read","GET",path,h):return False
                    started=await request("start","POST",path+"/game/start",h,json={"nickname":"CI player"})
                    if not started or started["answered"]!=0:return False
                    for q in range(10):
                        payload={"question":q,"choice":0}
                        result=await request("answer","POST",path+"/game/answer",h,json=payload)
                        if not result or result["answered"]!=q+1:return False
                    if not result["complete"] or result["correct"]!=10:return False
                    duplicate=await request("duplicate","POST",path+"/game/answer",h,json=payload)
                    if duplicate!=result:return False
                    board=await request("result","GET",path,h)
                    return bool(board and board["my_score"]==10 and board["my_attempt_scores"]==[10] and "answers" not in board)
                tasks=[asyncio.create_task(play(i,h)) for i,h in enumerate(players)]
                await asyncio.sleep(0)
                start=time.perf_counter();gate.set()
                completed=sum(await asyncio.gather(*tasks))
                elapsed=time.perf_counter()-start
                all_ms=sorted(v for values in timings.values() for v in values)
                def percentile(values,p):
                    ordered=sorted(values)
                    return round(ordered[max(0,math.ceil(len(ordered)*p)-1)],1) if ordered else None
                with psycopg.connect(dsn) as db:
                    counts=db.execute("SELECT count(*),count(DISTINCT (tree_id,participant_user_id)) FROM friend_results WHERE tree_id=ANY(%s::uuid[])",(trees,)).fetchone()
                pool_stats=get_pool(dsn).get_stats()
                assert pool_stats.get('pool_size',0)<=POOL_MAX
                report={"pool_max":POOL_MAX,"pool_size":pool_stats.get('pool_size',0),"pool_waits":pool_stats.get('requests_queued',0),"users":n,"trees":len(trees),"peak_in_flight":peak,"completed":completed,"requests":len(all_ms),"seconds":round(elapsed,2),"rps":round(len(all_ms)/elapsed,1),"p50_ms":percentile(all_ms,.5),"p95_ms":percentile(all_ms,.95),"p99_ms":percentile(all_ms,.99),"failures":dict(failures),"stored_results":counts[0],"unique_results":counts[1],"by_endpoint":{k:{"requests":len(v),"p95_ms":percentile(v,.95)} for k,v in timings.items()}}
                print("CI_LOAD_REPORT "+json.dumps(report,separators=(",",":")),flush=True)
                assert completed==n and not failures and counts==(n,n),report
    asyncio.run(run())

if __name__=="__main__":
    main()
