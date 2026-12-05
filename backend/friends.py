"""Telegram-authenticated friendship quizzes; ownership is account-bound."""
import secrets
from uuid import UUID
from typing import Annotated, Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, StringConstraints, model_validator
from backend.auth import digest, current_user, account_budget
from backend.db import connection
from backend.security import reserve_auth
from backend.avatars import avatars_enabled,safe_photo_url
from backend.friend_notifications import notify_completed

router=APIRouter(prefix="/api/friends",dependencies=[Depends(account_budget)])
Answer=Annotated[int,Field(strict=True,ge=0,le=3)]
Nickname=Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=40)]

class Quiz(BaseModel):
    nickname:Nickname
    answers:list[Answer]=Field(min_length=10,max_length=10)

class CreateTree(BaseModel):
    nickname:Nickname
    theme:Literal["classic","newyear","gifts"]="classic"
    answers:list[Answer]=Field(default_factory=list,max_length=10)
    gift_options:list[Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=60)]]=Field(default_factory=list,max_length=4)

    @model_validator(mode="after")
    def validate_theme(self):
        if self.theme=="gifts":
            if self.answers or not 2<=len(self.gift_options)<=4 or len({v.casefold() for v in self.gift_options})!=len(self.gift_options):
                raise ValueError("Provide two to four distinct gifts")
        elif len(self.answers)!=10 or self.gift_options:
            raise ValueError("Ten answers required")
        return self

class GiftVote(BaseModel):
    choice:Answer

class Attempt(Quiz):
    attempt_id:UUID
    share_avatar:bool=False

class GameStart(BaseModel):
    nickname:Nickname
    replay_legacy:bool=False

class GameAnswer(BaseModel):
    question:Annotated[int,Field(strict=True,ge=0,le=9)]
    choice:Answer

class AvatarConsent(BaseModel):
    share_avatar:bool=False

def score_answers(expected,actual):
    if len(expected)!=10 or len(actual)!=10:
        raise ValueError("Ten answers required")
    return sum(a==b for a,b in zip(expected,actual))

@router.get("/status")
def friends_status(conn=Depends(connection)):
    row=conn.execute("SELECT count(*)=8 AS ready FROM information_schema.columns WHERE table_schema='public' AND (table_name,column_name) IN (('friend_trees','owner_user_id'),('friend_results','participant_user_id'),('sessions','telegram_authenticated'),('friend_game_progress','tree_id'),('friend_game_progress','user_id'),('friend_game_progress','attempt_id'),('friend_game_progress','nickname'),('friend_game_progress','guesses'))").fetchone()
    if not row or not row["ready"]: raise HTTPException(503,"Friends schema not ready")
    return {"status":"ready"}

def read_tree(conn,tree_id,user):
    row=conn.execute("SELECT id,nickname,owner_user_id=%s AS is_owner,theme,gift_options FROM friend_trees WHERE id=%s AND owner_user_id IS NOT NULL",(user,tree_id)).fetchone()
    if row is None: raise HTTPException(404,"Tree not found")
    results=conn.execute("SELECT id,nickname,score,gift_choice,retry_score FROM (SELECT r.id,r.nickname,r.score,r.gift_choice,r.created_at,q.score AS retry_score FROM friend_results r LEFT JOIN friend_quiz_retries q ON q.result_id=r.id WHERE r.tree_id=%s AND r.participant_user_id IS NOT NULL) ranked ORDER BY GREATEST(score,COALESCE(retry_score,score)) DESC,created_at,id LIMIT 100",(tree_id,)).fetchall()
    mine=conn.execute("""SELECT id,score,gift_choice,(SELECT score FROM friend_quiz_retries q WHERE q.result_id=r.id) AS retry_score,EXISTS(SELECT 1 FROM friend_quiz_retries q WHERE q.result_id=r.id AND q.score IS NULL) AS retry_in_progress,EXISTS(SELECT 1 FROM friend_game_progress p WHERE p.tree_id=r.tree_id AND p.user_id=r.participant_user_id AND cardinality(p.guesses)=10) AS completed_game FROM friend_results r WHERE tree_id=%s AND participant_user_id=%s""",(tree_id,user)).fetchone()
    enabled=avatars_enabled()
    mine_share=False
    can_share=False
    if enabled:
        photos=conn.execute("""SELECT r.id,u.telegram_photo_url FROM friend_results r
            JOIN users u ON u.id=r.participant_user_id WHERE r.tree_id=%s AND r.share_avatar""",(tree_id,)).fetchall()
        by_id={p["id"]:safe_photo_url(p["telegram_photo_url"]) for p in photos}
        results=[{**r,"avatar_url":by_id.get(r["id"])} for r in results]
        profile=conn.execute("SELECT telegram_photo_url FROM users WHERE id=%s",(user,)).fetchone()
        can_share=bool(profile and safe_photo_url(profile["telegram_photo_url"]))
        consent=conn.execute("SELECT share_avatar FROM friend_results WHERE tree_id=%s AND participant_user_id=%s",(tree_id,user)).fetchone()
        mine_share=bool(consent and consent["share_avatar"])
    results=[dict(r) for r in results]
    for r in results:
        first=r["score"]
        second=r.pop("retry_score",None)
        if second is not None:
            r["score"]=max(first,second)
        if row.get("theme")!="gifts" and (row["is_owner"] or (mine and r["id"]==mine["id"])):
            r["attempt_scores"]=[first]+([second] if second is not None else [])
    first=mine["score"] if mine else None
    second=mine.get("retry_score") if mine else None
    is_quiz=row.get("theme")!="gifts"
    my_attempts=[first]+([second] if second is not None else []) if mine and is_quiz else []
    my_rank=next((i+1 for i,r in enumerate(results) if mine and r["id"]==mine["id"]),None)
    return {**row,"results":results,"my_gift_choice":mine.get("gift_choice") if mine else None,"my_score":max(my_attempts) if my_attempts else None,"my_attempt_scores":my_attempts,"my_can_retry":bool(is_quiz and mine and first<10 and second is None),"my_retry_in_progress":bool(is_quiz and mine and mine.get("retry_in_progress")),"my_rank":my_rank if row.get("theme")!="gifts" else None,"my_result_id":mine["id"] if mine else None,"legacy_result":bool(mine and row.get("theme")!="gifts" and not mine.get("completed_game",True)),"avatars_enabled":enabled,"can_share_avatar":can_share,"my_avatar_shared":mine_share}

@router.get("/me")
def my_tree(user=Depends(current_user),conn=Depends(connection)):
    row=conn.execute("SELECT id FROM friend_trees WHERE owner_user_id=%s",(user,)).fetchone()
    return read_tree(conn,row["id"],user) if row else None

@router.post("/trees",status_code=201)
def create_tree(data:CreateTree,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friends:create:"+str(user),conn,30)
    row=conn.execute("INSERT INTO friend_trees(owner_hash,nickname,answers,owner_user_id,theme,gift_options) VALUES (%s,%s,%s::smallint[],%s,%s,%s::text[]) ON CONFLICT(owner_user_id) WHERE owner_user_id IS NOT NULL DO NOTHING RETURNING id",(digest(secrets.token_urlsafe(32)),data.nickname,data.answers if data.theme!='gifts' else [0]*10,user,data.theme,data.gift_options)).fetchone()
    if row is None:
        row=conn.execute("SELECT id FROM friend_trees WHERE owner_user_id=%s",(user,)).fetchone()
    conn.commit()
    return read_tree(conn,row["id"],user)

@router.get("/trees/{tree_id}")
def get_tree(tree_id:UUID,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friends:read:"+str(user),conn,240)
    return read_tree(conn,tree_id,user)

@router.post("/trees/{tree_id}/attempts",status_code=201)
def attempt(tree_id:UUID,data:Attempt,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friends:attempt:"+str(user),conn,120)
    tree=conn.execute("SELECT answers,owner_user_id,theme FROM friend_trees WHERE id=%s AND owner_user_id IS NOT NULL FOR UPDATE",(tree_id,)).fetchone()
    if tree is None: raise HTTPException(404,"Tree not found")
    if tree["owner_user_id"]==user: raise HTTPException(403,"Owner cannot participate")
    if tree.get("theme")=="gifts": raise HTTPException(409,"Choose a gift instead")
    existing=conn.execute("SELECT id,score FROM friend_results WHERE tree_id=%s AND participant_user_id=%s",(tree_id,user)).fetchone()
    if existing: return existing
    progress=conn.execute("SELECT 1 FROM friend_game_progress WHERE tree_id=%s AND user_id=%s",(tree_id,user)).fetchone()
    if progress: raise HTTPException(409,"Finish the game already started")
    count=conn.execute("SELECT count(*) AS n FROM friend_results WHERE tree_id=%s AND participant_user_id IS NOT NULL",(tree_id,)).fetchone()["n"]
    if count>=100: raise HTTPException(409,"Tree is full")
    score=score_answers(tree["answers"],data.answers)
    row=conn.execute("INSERT INTO friend_results(tree_id,attempt_id,nickname,score,participant_user_id) VALUES (%s,%s,%s,%s,%s) ON CONFLICT(tree_id,attempt_id) DO NOTHING RETURNING id,score",(tree_id,data.attempt_id,data.nickname,score,user)).fetchone()
    if row is None: raise HTTPException(409,"Attempt identifier already used")
    if avatars_enabled() and data.share_avatar:
        conn.execute("UPDATE friend_results SET share_avatar=true WHERE id=%s AND participant_user_id=%s",(row["id"],user))
    conn.commit()
    notify_completed(conn,tree["owner_user_id"],user,tree_id,tree["answers"],data.answers,1)
    return row

@router.post("/trees/{tree_id}/gift")
def choose_gift(tree_id:UUID,data:GiftVote,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friends:gift:"+str(user),conn,30)
    tree=conn.execute("SELECT owner_user_id,theme,gift_options FROM friend_trees WHERE id=%s AND owner_user_id IS NOT NULL FOR UPDATE",(tree_id,)).fetchone()
    if not tree: raise HTTPException(404,"Tree not found")
    if tree["owner_user_id"]==user: raise HTTPException(403,"Owner cannot participate")
    if tree["theme"]!="gifts" or data.choice>=len(tree["gift_options"]): raise HTTPException(422,"Invalid gift")
    existing=conn.execute("SELECT gift_choice FROM friend_results WHERE tree_id=%s AND participant_user_id=%s",(tree_id,user)).fetchone()
    if existing:
        if existing["gift_choice"]!=data.choice: raise HTTPException(409,"Gift already chosen")
        return {"choice":data.choice}
    count=conn.execute("SELECT count(*) AS n FROM friend_results WHERE tree_id=%s AND participant_user_id IS NOT NULL",(tree_id,)).fetchone()["n"]
    if count>=100: raise HTTPException(409,"Tree is full")
    # A gift is a preference, not a score. Zero only satisfies the legacy non-null score column.
    profile=conn.execute("SELECT display_name FROM users WHERE id=%s",(user,)).fetchone()
    nickname=(str(profile.get("display_name") or "Guest")[:40] if profile else "Guest")
    conn.execute("INSERT INTO friend_results(tree_id,attempt_id,nickname,score,participant_user_id,gift_choice) VALUES (%s,gen_random_uuid(),%s,0,%s,%s)",(tree_id,nickname,user,data.choice))
    conn.commit()
    return {"choice":data.choice}

@router.put("/trees/{tree_id}/avatar")
def update_avatar(tree_id:UUID,data:AvatarConsent,user=Depends(current_user),conn=Depends(connection)):
    if not avatars_enabled():
        raise HTTPException(503,"Avatars not enabled")
    reserve_auth("friends:avatar:"+str(user),conn,60)
    row=conn.execute("UPDATE friend_results SET share_avatar=%s WHERE tree_id=%s AND participant_user_id=%s RETURNING id",(data.share_avatar,tree_id,user)).fetchone()
    if row is None:
        raise HTTPException(404,"Not found")
    conn.commit()
    return read_tree(conn,tree_id,user)

@router.delete("/trees/{tree_id}",status_code=204)
def delete_tree(tree_id:UUID,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friends:delete:"+str(user),conn,60)
    row=conn.execute("DELETE FROM friend_trees WHERE id=%s AND owner_user_id=%s RETURNING id",(tree_id,user)).fetchone()
    if row is None: raise HTTPException(404,"Tree not found")
    conn.commit()

def game_snapshot(expected,guesses):
    feedback=[a==b for a,b in zip(expected,guesses)]
    return {"answered":len(guesses),"correct":sum(feedback),"feedback":feedback,"complete":len(guesses)==10}

def locked_game_tree(conn,tid,user,exclusive=True):
    # Keep the tree alive while answering. Only starts and final first results
    # need exclusive tree locks to serialize capacity checks with legacy writes.
    lock="FOR UPDATE" if exclusive else "FOR KEY SHARE"
    tree=conn.execute("SELECT answers,owner_user_id,theme FROM friend_trees WHERE id=%s AND owner_user_id IS NOT NULL "+lock,(tid,)).fetchone()
    if not tree: raise HTTPException(404,"Tree not found")
    if tree["owner_user_id"]==user: raise HTTPException(403,"Owner cannot participate")
    if tree.get("theme")=="gifts": raise HTTPException(409,"Choose a gift instead")
    return tree

@router.post("/trees/{tree_id}/game/start")
def game_start(tree_id:UUID,data:GameStart,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friend-game:"+str(user),conn,30)
    tree=locked_game_tree(conn,tree_id,user)
    existing=conn.execute("SELECT score FROM friend_results WHERE tree_id=%s AND participant_user_id=%s",(tree_id,user)).fetchone()
    if existing:
        # Completed first scores never change, including legacy results.
        return {"answered":10,"correct":existing["score"],"feedback":[],"complete":True}
    else:
        count=conn.execute("SELECT count(*) AS n FROM friend_results WHERE tree_id=%s AND participant_user_id IS NOT NULL",(tree_id,)).fetchone()["n"]
        if count>=100: raise HTTPException(409,"Tree is full")
    conn.execute("INSERT INTO friend_game_progress(tree_id,user_id,nickname) VALUES (%s,%s,%s) ON CONFLICT(tree_id,user_id) DO NOTHING",(tree_id,user,data.nickname))
    progress=conn.execute("SELECT guesses FROM friend_game_progress WHERE tree_id=%s AND user_id=%s",(tree_id,user)).fetchone()
    conn.commit()
    return game_snapshot(tree["answers"],progress["guesses"])

@router.post("/trees/{tree_id}/game/answer")
def game_answer(tree_id:UUID,data:GameAnswer,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friend-game:"+str(user),conn,30)
    # Lock tree before progress, never upgrade a shared lock at the final answer.
    tree=locked_game_tree(conn,tree_id,user,exclusive=data.question==9)
    progress=conn.execute("SELECT guesses,nickname,attempt_id FROM friend_game_progress WHERE tree_id=%s AND user_id=%s FOR UPDATE",(tree_id,user)).fetchone()
    if not progress: raise HTTPException(409,"Start the game first")
    guesses=list(progress["guesses"])
    if data.question<len(guesses):
        if guesses[data.question]!=data.choice: raise HTTPException(409,"Answer already submitted")
        return game_snapshot(tree["answers"],guesses)
    if data.question!=len(guesses) or len(guesses)>=10: raise HTTPException(409,"Unexpected question")
    guesses.append(data.choice)
    result=game_snapshot(tree["answers"],guesses)
    if result["complete"]:
        existing=conn.execute("SELECT score FROM friend_results WHERE tree_id=%s AND participant_user_id=%s",(tree_id,user)).fetchone()
        if existing:
            raise HTTPException(409,"First attempt already completed")
        else:
            count=conn.execute("SELECT count(*) AS n FROM friend_results WHERE tree_id=%s AND participant_user_id IS NOT NULL",(tree_id,)).fetchone()["n"]
            if count>=100: raise HTTPException(409,"Tree is full")
            conn.execute("INSERT INTO friend_results(tree_id,attempt_id,nickname,score,participant_user_id) VALUES (%s,%s,%s,%s,%s)",(tree_id,progress["attempt_id"],progress["nickname"],result["correct"],user))
    conn.execute("UPDATE friend_game_progress SET guesses=%s::smallint[] WHERE tree_id=%s AND user_id=%s",(guesses,tree_id,user))
    conn.commit()
    if result["complete"]:
        notify_completed(conn,tree["owner_user_id"],user,tree_id,tree["answers"],guesses,1)
    return result

def retry_result(conn,tree_id,user):
    row=conn.execute("SELECT id,score FROM friend_results WHERE tree_id=%s AND participant_user_id=%s",(tree_id,user)).fetchone()
    if not row or row["score"]==10:
        raise HTTPException(409,"Retry unavailable")
    return row

@router.post("/trees/{tree_id}/retry/start")
def retry_start(tree_id:UUID,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friend-game:"+str(user),conn,30)
    tree=locked_game_tree(conn,tree_id,user)
    first=retry_result(conn,tree_id,user)
    conn.execute("INSERT INTO friend_quiz_retries(result_id) VALUES (%s) ON CONFLICT(result_id) DO NOTHING",(first["id"],))
    progress=conn.execute("SELECT guesses,score FROM friend_quiz_retries WHERE result_id=%s",(first["id"],)).fetchone()
    conn.commit()
    return game_snapshot(tree["answers"],progress["guesses"])

@router.post("/trees/{tree_id}/retry/answer")
def retry_answer(tree_id:UUID,data:GameAnswer,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friend-game:"+str(user),conn,30)
    # The first result already exists, so retrying never changes tree capacity.
    tree=locked_game_tree(conn,tree_id,user,exclusive=False)
    first=retry_result(conn,tree_id,user)
    progress=conn.execute("SELECT guesses,score FROM friend_quiz_retries WHERE result_id=%s FOR UPDATE",(first["id"],)).fetchone()
    if not progress: raise HTTPException(409,"Start the retry first")
    guesses=list(progress["guesses"])
    if data.question<len(guesses):
        if guesses[data.question]!=data.choice: raise HTTPException(409,"Answer already submitted")
        return game_snapshot(tree["answers"],guesses)
    if data.question!=len(guesses) or len(guesses)>=10: raise HTTPException(409,"Unexpected question")
    guesses.append(data.choice)
    result=game_snapshot(tree["answers"],guesses)
    conn.execute("UPDATE friend_quiz_retries SET guesses=%s::smallint[],score=%s WHERE result_id=%s",(guesses,result["correct"] if result["complete"] else None,first["id"]))
    conn.commit()
    if result["complete"]:
        notify_completed(conn,tree["owner_user_id"],user,tree_id,tree["answers"],guesses,2)
    return result


# The sender's account is used for anti-spam only; it is never returned to recipients.
class AnonymousGreeting(BaseModel):
    body:Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=300)]
    sealed:bool=False

def greeting_tree(conn,tid,user,lock=False):
    ready=conn.execute("SELECT to_regclass('public.friend_greetings') IS NOT NULL AS ready").fetchone()
    if not ready or not ready["ready"]:
        raise HTTPException(503,"Greetings not available")
    row=conn.execute("SELECT owner_user_id FROM friend_trees WHERE id=%s AND owner_user_id IS NOT NULL"+(" FOR UPDATE" if lock else ""),(tid,)).fetchone()
    if not row:
        raise HTTPException(404,"Tree not found")
    return row["owner_user_id"]==user

@router.get("/trees/{tree_id}/greetings")
def get_greetings(tree_id:UUID,user=Depends(current_user),conn=Depends(connection)):
    own=greeting_tree(conn,tree_id,user)
    if not own:
        sent=conn.execute("SELECT 1 FROM friend_greetings WHERE tree_id=%s AND sender_user_id=%s",(tree_id,user)).fetchone()
        return {"owner":False,"sent":bool(sent),"items":[]}
    rows=conn.execute("""SELECT g.id, g.unlock_at>now() AS sealed,
        CASE WHEN g.unlock_at<=now() THEN g.body ELSE NULL END AS body
        FROM friend_greetings g JOIN friend_trees t ON t.id=g.tree_id
        WHERE g.tree_id=%s AND t.owner_user_id=%s ORDER BY g.id LIMIT 100""",(tree_id,user)).fetchall()
    return {"owner":True,"sent":False,"items":rows}

@router.post("/trees/{tree_id}/greetings",status_code=201)
def send_greeting(tree_id:UUID,data:AnonymousGreeting,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friends:greeting:"+str(user),conn,8)
    if greeting_tree(conn,tree_id,user,lock=True):
        raise HTTPException(403,"Owner cannot send greetings")
    existing=conn.execute("SELECT 1 FROM friend_greetings WHERE tree_id=%s AND sender_user_id=%s",(tree_id,user)).fetchone()
    if existing:
        return {"sent":True}
    count=conn.execute("SELECT count(*) AS n FROM friend_greetings WHERE tree_id=%s",(tree_id,)).fetchone()["n"]
    if count>=100:
        raise HTTPException(409,"Greeting limit reached")
    conn.execute("""INSERT INTO friend_greetings(tree_id,sender_user_id,body,unlock_at)
        VALUES (%s,%s,%s,CASE WHEN %s THEN GREATEST(now(),TIMESTAMPTZ '2027-01-01 00:00:00+05') ELSE now() END)
        ON CONFLICT(tree_id,sender_user_id) DO NOTHING""",(tree_id,user,data.body,data.sealed))
    conn.commit()
    return {"sent":True}

@router.delete("/trees/{tree_id}/greetings/{greeting_id}",status_code=204)
def delete_greeting(tree_id:UUID,greeting_id:UUID,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friends:greeting-delete:"+str(user),conn,30)
    if not greeting_tree(conn,tree_id,user):
        raise HTTPException(403,"Owner only")
    row=conn.execute("""DELETE FROM friend_greetings g USING friend_trees t
        WHERE g.id=%s AND g.tree_id=%s AND t.id=g.tree_id AND t.owner_user_id=%s RETURNING g.id""",(greeting_id,tree_id,user)).fetchone()
    if not row:
        raise HTTPException(404,"Greeting not found")
    conn.commit()


# Shared trees are separate from quizzes and personal wishes.
class SharedTreeCreate(BaseModel):
    title:Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=60)]
    request_id:UUID

class SharedOrnament(BaseModel):
    nickname:Nickname
    kind:Literal["bauble","star","heart"]
    body:Annotated[str,StringConstraints(strip_whitespace=True,max_length=160)]=""

def shared_ready(conn):
    row=conn.execute("SELECT to_regclass('public.shared_trees') IS NOT NULL AND to_regclass('public.shared_tree_ornaments') IS NOT NULL AS ready").fetchone()
    if not row or not row["ready"]:
        raise HTTPException(503,"Shared trees unavailable")

def shared_tree_row(conn,tid,user,lock=False):
    row=conn.execute("SELECT id,title,owner_user_id=%s AS owner FROM shared_trees WHERE id=%s"+(" FOR UPDATE" if lock else ""),(user,tid)).fetchone()
    if not row:
        raise HTTPException(404,"Tree not found")
    return row

def read_shared_tree(conn,tid,user):
    row=shared_tree_row(conn,tid,user)
    items=conn.execute("""SELECT id,nickname,kind,body,participant_user_id=%s AS mine
        FROM shared_tree_ornaments WHERE tree_id=%s ORDER BY created_at,id LIMIT 100""",(user,tid)).fetchall()
    return {**row,"items":items}

@router.get("/shared")
def list_shared(user=Depends(current_user),conn=Depends(connection)):
    shared_ready(conn)
    return conn.execute("""SELECT t.id,t.title,t.owner_user_id=%s AS owner
        FROM shared_trees t WHERE t.owner_user_id=%s OR EXISTS(
        SELECT 1 FROM shared_tree_ornaments o WHERE o.tree_id=t.id AND o.participant_user_id=%s)
        ORDER BY t.created_at DESC,t.id LIMIT 100""",(user,user,user)).fetchall()

@router.post("/shared",status_code=201)
def create_shared(data:SharedTreeCreate,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("shared:create:"+str(user),conn,8)
    shared_ready(conn)
    conn.execute("SELECT id FROM users WHERE id=%s FOR UPDATE",(user,))
    existing=conn.execute("SELECT id FROM shared_trees WHERE owner_user_id=%s AND request_id=%s",(user,data.request_id)).fetchone()
    if existing:
        return read_shared_tree(conn,existing["id"],user)
    count=conn.execute("SELECT count(*) AS n FROM shared_trees WHERE owner_user_id=%s",(user,)).fetchone()["n"]
    if count>=5:
        raise HTTPException(409,"Tree limit reached")
    row=conn.execute("INSERT INTO shared_trees(owner_user_id,title,request_id) VALUES (%s,%s,%s) RETURNING id",(user,data.title,data.request_id)).fetchone()
    conn.commit()
    return read_shared_tree(conn,row["id"],user)

@router.get("/shared/{tid}")
def get_shared(tid:UUID,user=Depends(current_user),conn=Depends(connection)):
    shared_ready(conn)
    return read_shared_tree(conn,tid,user)

@router.put("/shared/{tid}/ornament")
def put_shared_ornament(tid:UUID,data:SharedOrnament,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("shared:ornament:"+str(user),conn,15)
    shared_ready(conn)
    shared_tree_row(conn,tid,user,lock=True)
    exists=conn.execute("SELECT id FROM shared_tree_ornaments WHERE tree_id=%s AND participant_user_id=%s",(tid,user)).fetchone()
    if not exists:
        count=conn.execute("SELECT count(*) AS n FROM shared_tree_ornaments WHERE tree_id=%s",(tid,)).fetchone()["n"]
        if count>=100:
            raise HTTPException(409,"Tree is full")
        joined=conn.execute("SELECT count(*) AS n FROM shared_tree_ornaments WHERE participant_user_id=%s",(user,)).fetchone()["n"]
        if joined>=95:
            raise HTTPException(409,"Membership limit reached")
    conn.execute("""INSERT INTO shared_tree_ornaments(tree_id,participant_user_id,nickname,kind,body)
        VALUES (%s,%s,%s,%s,%s) ON CONFLICT(tree_id,participant_user_id) DO UPDATE
        SET nickname=excluded.nickname,kind=excluded.kind,body=excluded.body""",(tid,user,data.nickname,data.kind,data.body))
    conn.commit()
    return read_shared_tree(conn,tid,user)

@router.delete("/shared/{tid}/ornaments/{oid}",status_code=204)
def delete_shared_ornament(tid:UUID,oid:UUID,user=Depends(current_user),conn=Depends(connection)):
    shared_ready(conn)
    row=conn.execute("""DELETE FROM shared_tree_ornaments o USING shared_trees t
        WHERE o.id=%s AND o.tree_id=%s AND t.id=o.tree_id AND
        (o.participant_user_id=%s OR t.owner_user_id=%s) RETURNING o.id""",(oid,tid,user,user)).fetchone()
    if not row:
        raise HTTPException(404,"Ornament not found")
    conn.commit()

@router.delete("/shared/{tid}",status_code=204)
def delete_shared(tid:UUID,user=Depends(current_user),conn=Depends(connection)):
    shared_ready(conn)
    row=conn.execute("DELETE FROM shared_trees WHERE id=%s AND owner_user_id=%s RETURNING id",(tid,user)).fetchone()
    if not row:
        raise HTTPException(404,"Tree not found")
    conn.commit()


# Public-in-app ranking is opt-in, and does not disclose invitation capabilities,
# member identities, messages or account identifiers.
class SharedRankingConsent(BaseModel):
    enabled:bool=Field(strict=True)

def ranking_ready(conn):
    shared_ready(conn)
    row=conn.execute("SELECT to_regclass('public.shared_tree_ranking') IS NOT NULL AS ready").fetchone()
    if not row or not row["ready"]:
        raise HTTPException(503,"Ranking unavailable")

@router.get("/shared-ranking")
def shared_ranking(user=Depends(current_user),conn=Depends(connection)):
    ranking_ready(conn)
    return conn.execute("""SELECT t.title,count(o.id)::int AS ornaments
        FROM shared_tree_ranking r JOIN shared_trees t ON t.id=r.tree_id
        JOIN shared_tree_ornaments o ON o.tree_id=t.id
        GROUP BY t.id,t.title,r.published_at
        ORDER BY count(o.id) DESC,r.published_at ASC,t.id ASC LIMIT 50""").fetchall()

@router.get("/shared/{tid}/ranking")
def shared_ranking_status(tid:UUID,user=Depends(current_user),conn=Depends(connection)):
    ranking_ready(conn)
    row=shared_tree_row(conn,tid,user)
    if not row["owner"]:
        raise HTTPException(404,"Tree not found")
    enabled=conn.execute("SELECT 1 FROM shared_tree_ranking WHERE tree_id=%s",(tid,)).fetchone()
    return {"enabled":bool(enabled)}

@router.put("/shared/{tid}/ranking")
def set_shared_ranking(tid:UUID,data:SharedRankingConsent,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("shared:ranking:"+str(user),conn,10)
    ranking_ready(conn)
    row=shared_tree_row(conn,tid,user,lock=True)
    if not row["owner"]:
        raise HTTPException(404,"Tree not found")
    if data.enabled:
        conn.execute("INSERT INTO shared_tree_ranking(tree_id) VALUES (%s) ON CONFLICT(tree_id) DO NOTHING",(tid,))
    else:
        conn.execute("DELETE FROM shared_tree_ranking WHERE tree_id=%s",(tid,))
    conn.commit()
    return {"enabled":data.enabled}
