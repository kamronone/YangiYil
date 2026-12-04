"""Telegram-authenticated friendship quizzes; ownership is account-bound."""
import secrets
from uuid import UUID
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, StringConstraints
from backend.auth import digest, current_user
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
    row=conn.execute("SELECT count(*)=3 AS ready FROM information_schema.columns WHERE table_schema='public' AND (table_name,column_name) IN (('friend_trees','owner_user_id'),('friend_results','participant_user_id'),('sessions','telegram_authenticated'))").fetchone()
    if not row or not row["ready"]: raise HTTPException(503,"Friends schema not ready")
    return {"status":"ready"}

def read_tree(conn,tree_id,user):
    row=conn.execute("SELECT id,nickname,owner_user_id=%s AS is_owner FROM friend_trees WHERE id=%s AND owner_user_id IS NOT NULL",(user,tree_id)).fetchone()
    if row is None: raise HTTPException(404,"Tree not found")
    results=conn.execute("SELECT id,nickname,score FROM friend_results WHERE tree_id=%s AND participant_user_id IS NOT NULL ORDER BY score DESC,created_at,id LIMIT 100",(tree_id,)).fetchall()
    mine=conn.execute("SELECT score FROM friend_results WHERE tree_id=%s AND participant_user_id=%s",(tree_id,user)).fetchone()
    return {**row,"results":results,"my_score":mine["score"] if mine else None}

@router.get("/me")
def my_tree(user=Depends(current_user),conn=Depends(connection)):
    row=conn.execute("SELECT id FROM friend_trees WHERE owner_user_id=%s",(user,)).fetchone()
    return read_tree(conn,row["id"],user) if row else None

@router.post("/trees",status_code=201)
def create_tree(data:Quiz,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friends:create",conn,30)
    row=conn.execute("INSERT INTO friend_trees(owner_hash,nickname,answers,owner_user_id) VALUES (%s,%s,%s::smallint[],%s) ON CONFLICT(owner_user_id) WHERE owner_user_id IS NOT NULL DO NOTHING RETURNING id",(digest(secrets.token_urlsafe(32)),data.nickname,data.answers,user)).fetchone()
    if row is None:
        row=conn.execute("SELECT id FROM friend_trees WHERE owner_user_id=%s",(user,)).fetchone()
    conn.commit()
    return read_tree(conn,row["id"],user)

@router.get("/trees/{tree_id}")
def get_tree(tree_id:UUID,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friends:read",conn,240)
    return read_tree(conn,tree_id,user)

@router.post("/trees/{tree_id}/attempts",status_code=201)
def attempt(tree_id:UUID,data:Attempt,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friends:attempt",conn,120)
    tree=conn.execute("SELECT answers,owner_user_id FROM friend_trees WHERE id=%s AND owner_user_id IS NOT NULL FOR UPDATE",(tree_id,)).fetchone()
    if tree is None: raise HTTPException(404,"Tree not found")
    if tree["owner_user_id"]==user: raise HTTPException(403,"Owner cannot participate")
    existing=conn.execute("SELECT id,score FROM friend_results WHERE tree_id=%s AND participant_user_id=%s",(tree_id,user)).fetchone()
    if existing: return existing
    count=conn.execute("SELECT count(*) AS n FROM friend_results WHERE tree_id=%s",(tree_id,)).fetchone()["n"]
    if count>=100: raise HTTPException(409,"Tree is full")
    score=score_answers(tree["answers"],data.answers)
    row=conn.execute("INSERT INTO friend_results(tree_id,attempt_id,nickname,score,participant_user_id) VALUES (%s,%s,%s,%s,%s) ON CONFLICT(tree_id,attempt_id) DO NOTHING RETURNING id,score",(tree_id,data.attempt_id,data.nickname,score,user)).fetchone()
    if row is None: raise HTTPException(409,"Attempt identifier already used")
    conn.commit()
    return row

@router.delete("/trees/{tree_id}",status_code=204)
def delete_tree(tree_id:UUID,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("friends:delete",conn,60)
    row=conn.execute("DELETE FROM friend_trees WHERE id=%s AND owner_user_id=%s RETURNING id",(tree_id,user)).fetchone()
    if row is None: raise HTTPException(404,"Tree not found")
    conn.commit()
