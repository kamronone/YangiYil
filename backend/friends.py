"""Public, unlisted friend quizzes. Owner capability never appears in share links."""
import secrets
import hmac
from uuid import UUID
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, StringConstraints
from backend.auth import digest, bearer
from backend.db import connection
from backend.security import reserve_auth

router=APIRouter(prefix="/api/friends")
Answer=Annotated[int,Field(strict=True,ge=0,le=3)]
Nickname=Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=40)]

class Quiz(BaseModel):
    nickname:Nickname
    answers:list[Answer]=Field(min_length=10,max_length=10)

class Attempt(Quiz):
    attempt_id:UUID

def score_answers(expected,actual):
    if len(expected)!=10 or len(actual)!=10:
        raise ValueError("Ten answers required")
    return sum(a==b for a,b in zip(expected,actual))

@router.get("/status")
def friends_status(conn=Depends(connection)):
    row=conn.execute("SELECT to_regclass('public.friend_trees') IS NOT NULL AND to_regclass('public.friend_results') IS NOT NULL AND to_regclass('public.auth_rate_buckets') IS NOT NULL AS ready").fetchone()
    if not row or not row["ready"]:
        raise HTTPException(503,"Friends schema not ready")
    return {"status":"ready"}

@router.post("/trees",status_code=201)
def create_tree(data:Quiz,conn=Depends(connection)):
    reserve_auth("friends:create",conn,30)
    token=secrets.token_urlsafe(32)
    row=conn.execute("INSERT INTO friend_trees(owner_hash,nickname,answers) VALUES (%s,%s,%s::smallint[]) RETURNING id",(digest(token),data.nickname,data.answers)).fetchone()
    conn.commit()
    return {"id":row["id"],"owner_token":token}

@router.get("/trees/{tree_id}")
def get_tree(tree_id:UUID,conn=Depends(connection)):
    reserve_auth("friends:read",conn,240)
    row=conn.execute("SELECT id,nickname FROM friend_trees WHERE id=%s",(tree_id,)).fetchone()
    if row is None: raise HTTPException(404,"Tree not found")
    results=conn.execute("SELECT id,nickname,score FROM friend_results WHERE tree_id=%s ORDER BY score DESC,created_at,id LIMIT 100",(tree_id,)).fetchall()
    return {"id":row["id"],"nickname":row["nickname"],"results":results}

@router.post("/trees/{tree_id}/attempts",status_code=201)
def attempt(tree_id:UUID,data:Attempt,conn=Depends(connection)):
    reserve_auth("friends:attempt",conn,120)
    tree=conn.execute("SELECT answers FROM friend_trees WHERE id=%s FOR UPDATE",(tree_id,)).fetchone()
    if tree is None: raise HTTPException(404,"Tree not found")
    existing=conn.execute("SELECT id,score FROM friend_results WHERE tree_id=%s AND attempt_id=%s",(tree_id,data.attempt_id)).fetchone()
    if existing is not None: return existing
    count=conn.execute("SELECT count(*) AS n FROM friend_results WHERE tree_id=%s",(tree_id,)).fetchone()["n"]
    if count>=100: raise HTTPException(409,"Tree is full")
    score=score_answers(tree["answers"],data.answers)
    row=conn.execute("INSERT INTO friend_results(tree_id,attempt_id,nickname,score) VALUES (%s,%s,%s,%s) RETURNING id,score",(tree_id,data.attempt_id,data.nickname,score)).fetchone()
    conn.commit()
    return row

@router.delete("/trees/{tree_id}",status_code=204)
def delete_tree(tree_id:UUID,credentials:HTTPAuthorizationCredentials|None=Depends(bearer),conn=Depends(connection)):
    reserve_auth("friends:delete",conn,60)
    if credentials is None or len(credentials.credentials)>128: raise HTTPException(401,"Owner key required")
    row=conn.execute("SELECT owner_hash FROM friend_trees WHERE id=%s FOR UPDATE",(tree_id,)).fetchone()
    if row is None or not hmac.compare_digest(row["owner_hash"],digest(credentials.credentials)): raise HTTPException(404,"Tree not found")
    conn.execute("DELETE FROM friend_trees WHERE id=%s",(tree_id,))
    conn.commit()
