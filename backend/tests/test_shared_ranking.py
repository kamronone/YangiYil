import pytest
from fastapi import HTTPException
from pydantic import ValidationError
from backend import friends

class Rows:
    def __init__(self,value):self.value=value
    def fetchone(self):return self.value
    def fetchall(self):return self.value

class Conn:
    def __init__(self,ready=True):self.ready=ready;self.enabled=False;self.calls=[]
    def execute(self,sql,params=()):
        self.calls.append((sql,params))
        if "to_regclass" in sql:return Rows({"ready":self.ready})
        if "SELECT id,title,owner_user_id" in sql:return Rows({"id":"tree","title":"Family","owner":params[0]=="owner"})
        if "SELECT t.title,count" in sql:
            assert "JOIN shared_tree_ranking" not in sql
            assert "FROM shared_tree_ranking" in sql and "ORDER BY count(o.id) DESC" in sql and "LIMIT 50" in sql
            assert "SELECT t.title,count(o.id)::int AS ornaments" in sql
            return Rows([{"title":"Family","ornaments":3}] if self.enabled else [])
        if "SELECT 1 FROM shared_tree_ranking" in sql:return Rows({"exists":True} if self.enabled else None)
        if "INSERT INTO shared_tree_ranking" in sql:self.enabled=True;return Rows(None)
        if "DELETE FROM shared_tree_ranking" in sql:self.enabled=False;return Rows(None)
        raise AssertionError(sql)
    def commit(self):pass

def test_opt_in_and_withdrawal(monkeypatch):
    monkeypatch.setattr(friends,"reserve_auth",lambda *args:None)
    conn=Conn()
    assert friends.shared_ranking("guest",conn)==[]
    assert friends.shared_ranking_status("tree","owner",conn)=={"enabled":False}
    friends.set_shared_ranking("tree",friends.SharedRankingConsent(enabled=True),"owner",conn)
    assert friends.shared_ranking("guest",conn)==[{"title":"Family","ornaments":3}]
    friends.set_shared_ranking("tree",friends.SharedRankingConsent(enabled=False),"owner",conn)
    assert friends.shared_ranking("guest",conn)==[]

def test_guest_cannot_publish(monkeypatch):
    monkeypatch.setattr(friends,"reserve_auth",lambda *args:None)
    conn=Conn()
    with pytest.raises(HTTPException) as error:
        friends.set_shared_ranking("tree",friends.SharedRankingConsent(enabled=True),"guest",conn)
    assert error.value.status_code==404 and not conn.enabled

def test_unavailable_schema_and_strict_consent():
    with pytest.raises(HTTPException) as error:friends.shared_ranking("guest",Conn(False))
    assert error.value.status_code==503
    with pytest.raises(ValidationError):friends.SharedRankingConsent(enabled="true")
