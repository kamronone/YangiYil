"""Real HTTP-handler/PostgreSQL concurrency test, only on the disposable CI service."""
import os
import secrets
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg.rows import dict_row
from backend.auth import digest
from backend.main import app

CI_PORT = int(os.getenv("YANGIYIL_CI_POSTGRES_PORT","55432"))
assert 1<=CI_PORT<=65535
DSN = f"postgresql://yy_ci:yy_ci_local_only@127.0.0.1:{CI_PORT}/yy_ci"
N = 12

@pytest.mark.skipif(os.getenv("YANGIYIL_CI_INTEGRATION") != "1", reason="requires disposable CI PostgreSQL")
def test_concurrent_quiz_and_retry(monkeypatch):
    assert not os.getenv("VERCEL_ENV") and not os.getenv("VERCEL")
    monkeypatch.setenv("DATABASE_URL", DSN)
    monkeypatch.setenv("FRIEND_AVATARS_ENABLED", "false")
    with psycopg.connect(DSN, autocommit=True, row_factory=dict_row) as db:
        assert db.execute("SELECT current_database() AS db").fetchone()["db"] == "yy_ci"
        assert db.execute("SELECT count(*) AS n FROM information_schema.tables WHERE table_schema='public'").fetchone()["n"] == 0
        root = Path(__file__).resolve().parents[1] / "migrations"
        for migration in ("001_initial.sql", "004_security.sql", "005_friends.sql", "006_telegram_only.sql", "091_friend_avatars.sql", "092_friend_game.sql", "093_friend_themes.sql", "094_friend_quiz_retries.sql", "095_admin_broadcasts.sql", "096_broadcast_opt_out.sql", "097_broadcast_media.sql", "098_broadcast_custom_photo.sql", "099_broadcast_schedule.sql", "100_broadcast_rich.sql", "101_daily_activity.sql", "102_friend_greetings.sql", "103_shared_trees.sql", "104_shared_tree_ranking.sql"):
            db.execute((root / migration).read_text())
        accounts = []
        for i in range(N + 1):
            uid = db.execute("INSERT INTO users(telegram_id,display_name) VALUES (%s,%s) RETURNING id", (9000000000+i, f"CI guest {i}")).fetchone()["id"]
            token = secrets.token_urlsafe(32)
            db.execute("INSERT INTO sessions(token_hash,user_id,expires_at,telegram_authenticated) VALUES (%s,%s,now()+interval '1 hour',true)", (digest(token), uid))
            accounts.append((uid, {"Authorization": "Bearer " + token}))

    def request(client, method, url, headers, status=200, **kwargs):
        response = client.request(method, url, headers=headers, **kwargs)
        assert response.status_code == status, (method, url, response.status_code, response.text[:200])
        return response.json()

    # Verify the single aggregate endpoint against real migrated tables, scoped to the session.
    with psycopg.connect(DSN, autocommit=True) as db:
        owner, guest = accounts[0][0], accounts[1][0]
        db.execute("INSERT INTO wishes(user_id,body) VALUES (%s,'CI wish 1'),(%s,'CI wish 2'),(%s,'other account')", (owner,owner,guest))
        db.execute("INSERT INTO capsules(user_id,open_on,ciphertext) VALUES (%s,DATE '2027-12-31',%s)", (owner,b"ci-only"))
        db.execute("INSERT INTO advent_openings(user_id,day) VALUES (%s,1),(%s,3),(%s,2)", (owner,owner,guest))
        group = db.execute("INSERT INTO santa_groups(owner_id,name,budget,invite_hash) VALUES (%s,'CI group',0,%s) RETURNING id", (owner,digest('ci-awards-group'))).fetchone()[0]
        db.execute("INSERT INTO santa_members(group_id,user_id) VALUES (%s,%s)", (group,owner))
    with TestClient(app) as client:
        summary = request(client, "GET", "/api/awards/summary", accounts[0][1])
        assert summary == {"wish_count":2,"santa_count":1,"capsule_count":1,"opened":[1,3]}
        assert request(client, "GET", "/api/awards/summary", accounts[1][1]) == {"wish_count":1,"santa_count":0,"capsule_count":0,"opened":[2]}
        assert client.get("/api/awards/summary").status_code == 401
        print("CI_AWARDS_SUMMARY_OK accounts=2 private_payload=counts_only")
        tree = request(client, "POST", "/api/friends/trees", accounts[0][1], 201, json={"nickname":"CI owner","answers":[0]*10})
    base = "/api/friends/trees/" + tree["id"]
    # Validate new SQL and authorization against disposable PostgreSQL.
    from uuid import uuid4
    monkeypatch.setenv("ADMIN_TELEGRAM_IDS", "9000000000")
    with TestClient(app) as client:
        owner_headers, guest_headers = accounts[0][1], accounts[1][1]
        assert client.post(base+"/greetings",headers=owner_headers,json={"body":"self"}).status_code==403
        assert request(client,"POST",base+"/greetings",guest_headers,201,json={"body":"CI wish"})=={"sent":True}
        assert request(client,"POST",base+"/greetings",guest_headers,201,json={"body":"duplicate"})=={"sent":True}
        assert request(client,"GET",base+"/greetings",guest_headers)=={"owner":False,"sent":True,"items":[]}
        greeting=request(client,"GET",base+"/greetings",owner_headers)["items"][0]
        assert greeting["body"]=="CI wish" and set(greeting)=={"id","sealed","body"}
        assert client.delete(base+"/greetings/"+greeting["id"],headers=guest_headers).status_code==403
        with psycopg.connect(DSN,autocommit=True) as db:
            db.execute("UPDATE friend_greetings SET unlock_at=now()+interval '1 day' WHERE id=%s",(greeting["id"],))
        assert request(client,"GET",base+"/greetings",owner_headers)["items"][0]["body"] is None
        assert client.delete(base+"/greetings/"+greeting["id"],headers=owner_headers).status_code==204
        payload={"title":"CI shared","request_id":str(uuid4())}
        shared=request(client,"POST","/api/friends/shared",owner_headers,201,json=payload)
        assert request(client,"POST","/api/friends/shared",owner_headers,201,json=payload)["id"]==shared["id"]
        path="/api/friends/shared/"+shared["id"]
        assert request(client,"GET",path+"/ranking",owner_headers)=={"enabled":False}
        assert client.put(path+"/ranking",headers=guest_headers,json={"enabled":True}).status_code==404
        for body in ("first","updated"):
            result=request(client,"PUT",path+"/ornament",guest_headers,json={"nickname":"CI","kind":"star","body":body})
            assert len(result["items"])==1 and result["items"][0]["body"]==body
        assert request(client,"GET","/api/friends/shared-ranking",guest_headers)==[]
        request(client,"PUT",path+"/ranking",owner_headers,json={"enabled":True})
        assert request(client,"GET","/api/friends/shared-ranking",guest_headers)==[{"title":"CI shared","ornaments":1}]
        request(client,"PUT",path+"/ranking",owner_headers,json={"enabled":False})
        assert request(client,"GET","/api/friends/shared-ranking",guest_headers)==[]
        assert client.delete(path,headers=guest_headers).status_code==404
        assert client.delete(path,headers=owner_headers).status_code==204
        for _ in range(2):
            assert client.post("/api/activity/visit",headers=guest_headers,json={"section":"friends","source":"friend_invite"}).status_code==204
        assert client.get("/api/admin/growth",headers=guest_headers).status_code==403
        growth=request(client,"GET","/api/admin/growth",owner_headers)
        assert growth["available"] and growth["visitors"]==1 and growth["invited"]==1
        assert growth["sections"]=={"friends":1} and growth["sources"]=={"friend_invite":1}
        assert request(client,"GET","/api/awards/collection",owner_headers)["wishes"]==2
        with psycopg.connect(DSN,autocommit=True) as db:
            db.execute("DELETE FROM daily_activity")
        print("CI_NEW_FEATURES_OK greetings shared_tree ranking growth collection")
    # Authorization checks on actual DB records; all identities are disposable CI fixtures.
    monkeypatch.setenv("ADMIN_TELEGRAM_IDS", "9000000000")
    with TestClient(app) as client:
        owner_headers, guest_headers = accounts[0][1], accounts[1][1]
        own_wishes = request(client,"GET","/api/wishes",owner_headers)
        own_capsules = request(client,"GET","/api/capsules",owner_headers)
        assert len(own_wishes) == 2 and len(own_capsules) == 1
        assert client.delete("/api/wishes/"+own_wishes[0]["id"],headers=guest_headers).status_code == 404
        assert client.get("/api/capsules/"+own_capsules[0]["id"],headers=guest_headers).status_code == 404
        assert client.get("/api/capsules/"+own_capsules[0]["id"],headers=owner_headers).status_code == 403
        assert client.delete(base,headers=guest_headers).status_code == 404
        assert client.post(base+"/game/start",headers=owner_headers,json={"nickname":"Owner"}).status_code == 403
        assert request(client,"GET","/api/admin/access",owner_headers) == {"allowed":True}
        assert client.get("/api/admin/access",headers=guest_headers).status_code == 403
        assert client.get("/api/admin/access").status_code == 401
        assert client.get("/api/wishes",headers={"Authorization":"Bearer "+secrets.token_urlsafe(32)}).status_code == 401
        # A stale admin session cannot access even the admin access probe.
        with psycopg.connect(DSN,autocommit=True) as db:
            token = secrets.token_urlsafe(32)
            db.execute("INSERT INTO sessions(token_hash,user_id,expires_at,telegram_authenticated,authenticated_at) VALUES (%s,%s,now()+interval '1 hour',true,now()-interval '30 minutes')",(digest(token),accounts[0][0]))
        assert client.get("/api/admin/access",headers={"Authorization":"Bearer "+token}).status_code == 403
        assert len(request(client,"GET","/api/wishes",owner_headers)) == 2
        assert request(client,"GET",base,owner_headers)["is_owner"]
    with TestClient(app) as client:
        from uuid import uuid4
        owner_headers, guest_headers = accounts[0][1], accounts[1][1]
        assert request(client,"GET","/api/broadcast/preferences",guest_headers)=={"enabled":False,"opted_out":False}
        assert request(client,"PUT","/api/broadcast/preferences",guest_headers,json={"enabled":True})=={"enabled":True,"opted_out":False}
        assert client.get("/api/admin/users",headers=guest_headers).status_code==403
        assert client.get("/api/admin/broadcasts",headers=guest_headers).status_code==403
        with psycopg.connect(DSN,autocommit=True) as db:
            db.execute("UPDATE users SET telegram_username='ci_guest_1' WHERE id=%s",(accounts[1][0],))
        assert len(request(client,"GET","/api/admin/users?q=%40ci_guest_1",owner_headers)["users"])==1
        directory=request(client,"GET","/api/admin/users",owner_headers)
        assert len(directory["users"])==N+1
        assert all("telegram_id" not in r for r in directory["users"])
        assert request(client,"GET","/api/admin/broadcasts",owner_headers)["eligible"]==1
        payload={"id":str(uuid4()),"body":"CI test only","expected_recipients":1}
        assert client.post("/api/admin/broadcasts",headers=guest_headers,json=payload).status_code==403
        campaign=request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=payload)
        assert campaign["counts"]["pending"]==1
        assert request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=payload)==campaign
        assert client.post("/api/admin/broadcasts/"+payload["id"]+"/send",headers=owner_headers).status_code==403
        assert request(client,"PUT","/api/broadcast/preferences",guest_headers,json={"enabled":False})=={"enabled":False,"opted_out":True}
        assert request(client,"GET","/api/admin/broadcasts",owner_headers)["eligible"]==0
        assert client.post("/api/admin/broadcasts/test",headers=guest_headers,json={"body":"test"}).status_code==403
        assert client.post("/api/admin/broadcasts/test",headers=owner_headers,json={"body":"test"}).status_code==403
        # Simulate Telegram delivery with an in-process stub; no external HTTP calls.
        from backend import broadcasts
        delivered=[]
        with monkeypatch.context() as mock:
            mock.setenv("VERCEL_ENV","production")
            mock.setenv("TELEGRAM_BOT_TOKEN","ci-fake-token-never-sent")
            mock.setenv("TELEGRAM_BOT_USERNAME","CIYangiYilBot")
            mock.setattr(broadcasts,"deliver",lambda client,token,chat_id,text: delivered.append((chat_id,text)) or "sent")
            assert request(client,"POST","/api/admin/broadcasts/test",owner_headers,json={"body":"self test","chat_id":9000000001})=={"status":"sent"}
            assert len(delivered)==1 and delivered[0][0]==9000000000 and "TEST" in delivered[0][1]
            second=client.post("/api/admin/broadcasts/test",headers=owner_headers,json={"body":"second"})
            # Fixed-minute buckets allow a second request only across a minute boundary.
            with psycopg.connect(DSN,autocommit=True) as db:
                buckets=db.execute("SELECT bucket,hits FROM auth_rate_buckets WHERE scope=%s ORDER BY bucket",("admin:broadcast:test:"+str(accounts[0][0]),)).fetchall()
            assert all(hits==1 for _,hits in buckets)
            if second.status_code==200:
                assert len(buckets)==2 and len(delivered)==2 and all(v[0]==9000000000 for v in delivered)
            else:
                assert second.status_code==429 and len(buckets)==1 and len(delivered)==1
            delivered.clear()
            skipped=request(client,"POST","/api/admin/broadcasts/"+payload["id"]+"/send",owner_headers)
            assert skipped["counts"]["skipped"]==1 and delivered==[]
            request(client,"PUT","/api/broadcast/preferences",guest_headers,json={"enabled":True})
            fresh={"id":str(uuid4()),"body":"CI fresh test","expected_recipients":1}
            request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=fresh)
            sent=request(client,"POST","/api/admin/broadcasts/"+fresh["id"]+"/send",owner_headers)
            assert sent["counts"]["sent"]==1 and len(delivered)==1
            assert request(client,"POST","/api/admin/broadcasts/"+fresh["id"]+"/send",owner_headers)["counts"]["sent"]==1
            assert len(delivered)==1 and delivered[0][0]==9000000001
            request(client,"PUT","/api/broadcast/preferences",guest_headers,json={"enabled":False})
        # Telegram-signed write permission enables service messages without a separate in-app opt-in.
        import hashlib,hmac,json,time
        from urllib.parse import urlencode
        def signed_login(telegram_id, allow, nonce):
            fields={"auth_date":str(int(time.time())),"query_id":nonce,"user":json.dumps({"id":telegram_id,"first_name":"CI guest","allows_write_to_pm":allow})}
            secret=hmac.new(b"WebAppData",b"ci-native-permission-token",hashlib.sha256).digest()
            fields["hash"]=hmac.new(secret,"\n".join(f"{k}={v}" for k,v in sorted(fields.items())).encode(),hashlib.sha256).hexdigest()
            return fields
        with monkeypatch.context() as mock:
            mock.setenv("TELEGRAM_BOT_TOKEN","ci-native-permission-token")
            for index,allow,expected in [(2,True,True),(3,False,False),(1,True,False)]:
                fields=signed_login(9000000000+index,allow,"native-"+str(index))
                login=client.post("/api/auth/telegram",json={"init_data":urlencode(fields)})
                assert login.status_code==200,login.text
                headers={"Authorization":"Bearer "+login.json()["access_token"]}
                pref=request(client,"GET","/api/broadcast/preferences",headers)
                assert pref["enabled"] is expected and pref["opted_out"] is (index==1)
            fields=signed_login(9000000004,False,"tampered")
            fields["user"]=json.dumps({"id":9000000004,"first_name":"CI guest","allows_write_to_pm":True})
            assert client.post("/api/auth/telegram",json={"init_data":urlencode(fields)}).status_code==401
            assert request(client,"GET","/api/admin/broadcasts",owner_headers)["eligible"]==1
            assert request(client,"GET","/api/admin/broadcasts",owner_headers)["registered"]==N+1
        # Explicit audience selection must not expand to other eligible recipients.
        with psycopg.connect(DSN,autocommit=True) as db:
            db.execute("UPDATE users SET broadcast_opted_in_at=now() WHERE id=%s",(accounts[5][0],))
        selected_id=str(accounts[2][0])
        only={"id":str(uuid4()),"body":"CI selected only","expected_recipients":1,"recipient_ids":[selected_id]}
        chosen=request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=only)
        assert chosen["total"]==1
        assert request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=only)==chosen
        assert client.post("/api/admin/broadcasts",headers=owner_headers,json={**only,"recipient_ids":[str(accounts[5][0])]}).status_code==409
        assert client.post("/api/admin/broadcasts",headers=owner_headers,json={**only,"id":str(uuid4()),"recipient_ids":[str(accounts[1][0])]}).status_code==409
        assert client.post("/api/admin/broadcasts",headers=owner_headers,json={**only,"id":str(uuid4()),"recipient_ids":[selected_id,selected_id],"expected_recipients":2}).status_code==422
        with psycopg.connect(DSN,autocommit=True) as db:
            rows=db.execute("SELECT user_id FROM admin_broadcast_recipients WHERE broadcast_id=%s",(only["id"],)).fetchall()
            assert rows==[(accounts[2][0],)]
        delivered.clear()
        with monkeypatch.context() as mock:
            mock.setenv("VERCEL_ENV","production")
            mock.setenv("TELEGRAM_BOT_TOKEN","ci-fake-token-never-sent")
            mock.setenv("TELEGRAM_BOT_USERNAME","CIYangiYilBot")
            mock.setattr(broadcasts,"deliver",lambda client,token,chat_id,text: delivered.append((chat_id,text)) or "sent")
            sent=request(client,"POST","/api/admin/broadcasts/"+only["id"]+"/send",owner_headers)
            assert sent["counts"]["sent"]==1 and len(delivered)==1 and delivered[0][0]==9000000002
        rich={**only,"id":str(uuid4()),"body":"CI rich photo","photo":"newyear","button":"Open YangiYil"}
        media=request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=rich)
        assert media["photo"]=="newyear" and media["button"]=="Open YangiYil"
        assert request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=rich)==media
        assert client.post("/api/admin/broadcasts",headers=owner_headers,json={**rich,"button":"Changed"}).status_code==409
        assert client.post("/api/admin/broadcasts",headers=owner_headers,json={**rich,"id":str(uuid4()),"photo":"https://invalid.test"}).status_code==422
        assert client.post("/api/admin/broadcasts",headers=owner_headers,json={**rich,"id":str(uuid4()),"body":"🎄"*401}).status_code==422
        # Start a new simulated rate-limit window in disposable CI PostgreSQL.
        # Production still enforces its original admin request budget.
        with psycopg.connect(DSN,autocommit=True) as db:
            db.execute("UPDATE auth_rate_buckets SET hits=1 WHERE scope=%s",("admin:read:"+str(accounts[0][0]),))
        import base64,io
        from PIL import Image
        picture=io.BytesIO()
        Image.new("RGB",(100,100),"green").save(picture,"JPEG")
        encoded=base64.b64encode(picture.getvalue()).decode("ascii")
        custom={**only,"id":str(uuid4()),"body":"CI custom image","custom_photo":encoded}
        saved=request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=custom)
        assert saved["has_custom_photo"] is True and "custom_photo" not in saved
        assert request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=custom)==saved
        path="/api/admin/broadcasts/"+custom["id"]+"/photo"
        assert client.get(path,headers=guest_headers).status_code==403
        assert client.get(path).status_code==401
        loaded=request(client,"GET",path,owner_headers)
        assert Image.open(io.BytesIO(base64.b64decode(loaded["jpeg"]))).format=="JPEG"
        assert client.post("/api/admin/broadcasts",headers=owner_headers,json={**custom,"id":str(uuid4()),"photo":"newyear"}).status_code==422
        from datetime import datetime,timedelta,timezone
        with psycopg.connect(DSN,autocommit=True) as db:
            db.execute("UPDATE auth_rate_buckets SET hits=1 WHERE scope=%s",("admin:read:"+str(accounts[0][0]),))
            db.execute("UPDATE auth_rate_buckets SET hits=1 WHERE scope=%s",("admin:broadcast:send",))
        scheduled={**only,"id":str(uuid4()),"body":"CI scheduled","scheduled_at":(datetime.now(timezone.utc)+timedelta(days=1)).isoformat()}
        plan=request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=scheduled)
        assert plan["scheduled_at"] and not plan["cancelled_at"]
        assert request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=scheduled)==plan
        assert client.post("/api/admin/broadcasts/"+scheduled["id"]+"/cancel",headers=guest_headers).status_code==403
        with monkeypatch.context() as mock:
            mock.setenv("VERCEL_ENV","production")
            mock.setenv("TELEGRAM_BOT_TOKEN","ci-fake-token-never-sent")
            mock.setenv("TELEGRAM_BOT_USERNAME","CIYangiYilBot")
            mock.setattr(broadcasts,"deliver",lambda client,token,chat_id,text: delivered.append((chat_id,text)) or "sent")
            delivered.clear()
            assert client.post("/api/admin/broadcasts/"+scheduled["id"]+"/send",headers=owner_headers).status_code==409
            assert broadcasts.run_scheduled()["processed"]==0 and not delivered
            with psycopg.connect(DSN,autocommit=True) as db:
                db.execute("UPDATE admin_broadcasts SET scheduled_at=now()-interval '1 minute' WHERE id=%s",(scheduled["id"],))
            assert broadcasts.run_scheduled()["processed"]==1 and len(delivered)==1 and delivered[0][0]==9000000002
            assert broadcasts.run_scheduled()["processed"]==0
            pending={**scheduled,"id":str(uuid4())}
            request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=pending)
            cancel=request(client,"POST","/api/admin/broadcasts/"+pending["id"]+"/cancel",owner_headers)
            assert cancel["cancelled_at"] and cancel["counts"]["skipped"]==1
            assert request(client,"POST","/api/admin/broadcasts/"+pending["id"]+"/cancel",owner_headers)==cancel
            assert client.post("/api/admin/broadcasts/"+pending["id"]+"/send",headers=owner_headers).status_code==409
            with psycopg.connect(DSN,autocommit=True) as db:
                db.execute("UPDATE admin_broadcasts SET scheduled_at=now()-interval '1 minute' WHERE id=%s",(pending["id"],))
            assert broadcasts.run_scheduled()["processed"]==0 and len(delivered)==1
        with psycopg.connect(DSN,autocommit=True) as db:
            db.execute("UPDATE auth_rate_buckets SET hits=1 WHERE scope=%s",("admin:read:"+str(accounts[0][0]),))
        rich_message={**only,"id":str(uuid4()),"body":"CI Rich","rich":True,"button":"Open","button_style":"success"}
        rich_saved=request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=rich_message)
        assert rich_saved["rich"] is True and rich_saved["button_style"]=="success"
        assert request(client,"POST","/api/admin/broadcasts",owner_headers,201,json=rich_message)==rich_saved
        assert client.post("/api/admin/broadcasts",headers=owner_headers,json={**rich_message,"button_style":"danger"}).status_code==409
        print("CI_RICH_BROADCAST_OK immutable=true styles=true")
        print("CI_SCHEDULED_BROADCAST_OK future_blocked=true automatic_due_only=true manual_drafts_untouched=true cancellation=true duplicates=0")
        print("CI_CUSTOM_PHOTO_OK private=true immutable=true format_checked=true")
        print("CI_BROADCAST_MEDIA_OK stored=true validated=true immutable=true")
        print("CI_SELECTED_RECIPIENTS_OK exclusive=true changed_selection_blocked=true opted_out_blocked=true duplicates_blocked=true")
        print("CI_NATIVE_WRITE_PERMISSION_OK signed=true opt_out_preserved=true tampering_blocked=true")
        print("CI_BROADCAST_DELIVERY_OK mocked=true opt_out_skipped=true duplicates=0")
    print("CI_BROADCAST_PRIVACY_OK admin_only=true consent=true idempotent=true preview_send_blocked=true")
    print("CI_ACCOUNT_ISOLATION_OK unauthorized_mutations=blocked private_capsule=blocked admin_allowlist=verified stale_session=blocked")
    barrier = Barrier(N, timeout=45)

    def play(i):
        headers = accounts[i+1][1]
        first = i % 11
        second = 10 if i % 2 == 0 else 0
        with TestClient(app) as client:
            barrier.wait()
            def post(suffix, data, status=200):
                return request(client, "POST", base+suffix, headers, status, json=data)
            assert post("/game/start", {"nickname":f"CI guest {i+1}"})["answered"] == 0
            for q in range(10):
                payload = {"question":q,"choice":int(q>=first)}
                if i == 0 and q == 9:
                    # Two real requests with the same account and same final answer.
                    both = Barrier(2, timeout=15)
                    def duplicate():
                        with TestClient(app) as other:
                            both.wait()
                            return request(other, "POST", base+"/game/answer", headers, json=payload)
                    with ThreadPoolExecutor(max_workers=2) as pair:
                        a, b = list(pair.map(lambda _: duplicate(), range(2)))
                    assert a == b
                    result = a
                else:
                    result = post("/game/answer", payload)
                assert result["answered"] == q+1
            assert result["complete"] and result["correct"] == first
            if first == 10:
                post("/retry/start", {}, 409)
                expected = [first]
            else:
                assert post("/retry/start", {})["answered"] == 0
                for q in range(10):
                    payload = {"question":q,"choice":int(q>=second)}
                    result = post("/retry/answer", payload)
                    assert result["answered"] == q+1
                assert result["complete"] and result["correct"] == second
                assert post("/retry/answer", payload) == result
                post("/retry/answer", {"question":9,"choice":1-payload["choice"]}, 409)
                assert post("/retry/start", {})["complete"]
                expected = [first,second]
            own = request(client, "GET", base, headers)
            assert own["my_attempt_scores"] == expected
            assert own["my_score"] == max(expected)
            assert not own["my_can_retry"]
            assert "answers" not in own
            assert sum("attempt_scores" in r for r in own["results"]) == 1
            return expected

    with ThreadPoolExecutor(max_workers=N) as pool:
        histories = list(pool.map(play, range(N)))
    with TestClient(app) as client:
        board = request(client, "GET", base, accounts[0][1])
        assert len(board["results"]) == N
        assert sorted(r["attempt_scores"] for r in board["results"]) == sorted(histories)
        scores = [r["score"] for r in board["results"]]
        assert scores == sorted(scores, reverse=True)
        assert "answers" not in board
    with psycopg.connect(DSN, row_factory=dict_row) as db:
        rows = db.execute("SELECT r.score AS first,q.score AS second,cardinality(p.guesses) AS first_count,cardinality(q.guesses) AS retry_count FROM friend_results r JOIN friend_game_progress p ON p.tree_id=r.tree_id AND p.user_id=r.participant_user_id LEFT JOIN friend_quiz_retries q ON q.result_id=r.id").fetchall()
        assert len(rows) == N
        assert all(r["first_count"] == 10 and (r["retry_count"] is None or r["retry_count"] == 10) for r in rows)
        assert sorted([r["first"]] + ([r["second"]] if r["second"] is not None else []) for r in rows) == sorted(histories)
        retries = db.execute("SELECT count(*) AS n FROM friend_quiz_retries").fetchone()["n"]
        assert retries == N-1
    # Aggregate only: daily ranges and unique users, with private content absent.
    with psycopg.connect(DSN,autocommit=True) as db:
        db.execute("UPDATE auth_rate_buckets SET hits=1 WHERE scope=%s",("admin:read:"+str(accounts[0][0]),))
    with TestClient(app) as client:
        assert client.get("/api/admin/analytics").status_code==401
        assert client.get("/api/admin/analytics",headers=accounts[1][1]).status_code==403
        assert client.get("/api/admin/analytics?days=8",headers=accounts[0][1]).status_code==422
        a=request(client,"GET","/api/admin/analytics?days=7",accounts[0][1])
        longer=request(client,"GET","/api/admin/analytics?days=30",accounts[0][1])
        assert a["period"]==7 and len(a["activity"]["days"])==7 and len(longer["activity"]["days"])==30
        assert a["activity"]["active_users"]==N+1 and a["activity"]["registered"]==N+1
        assert a["activity"]["features"]=={"trees":1,"results":N,"wishes":3,"capsules":1,"groups":1}
        assert a["activity"]["actions"]==N+6
        assert sum(d["actions"] for d in a["activity"]["days"])==N+6
        assert sum(d["registered"] for d in a["activity"]["days"])==N+1
        assert a["audience"]["users"]==N+1 and a["delivery"]["sent"]>=3
        assert a["campaigns"]["cancelled"]==1
        serialized=str(a)
        assert "CI wish" not in serialized and "CI guest" not in serialized and "telegram_id" not in serialized
    print("CI_ADMIN_ANALYTICS_OK unique_users=true daily_ranges=true aggregate_only=true admin_only=true")
    print(f"CI_POSTGRES_CONCURRENCY_OK participants={N} first_attempts={N} retries={retries} answers={(N+retries)*10} duplicate_final=1")
