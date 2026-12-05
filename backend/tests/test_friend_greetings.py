import pytest
from fastapi import HTTPException
from pydantic import ValidationError
from backend import friends

class Row:
    def __init__(self,value): self.value=value
    def fetchone(self): return self.value
    def fetchall(self): return self.value

class Conn:
    def __init__(self,ready=True): self.ready=ready;self.saved=False;self.calls=[]
    def execute(self,sql,params=()):
        self.calls.append((sql,params))
        if "to_regclass" in sql:return Row({"ready":self.ready})
        if "SELECT owner_user_id" in sql:return Row({"owner_user_id":"owner"})
        if "SELECT 1 FROM friend_greetings" in sql:return Row({"sent":True} if self.saved else None)
        if "SELECT count(*)" in sql:return Row({"n":0})
        if "INSERT INTO friend_greetings" in sql:self.saved=True;return Row(None)
        if "SELECT g.id" in sql:
            assert "CASE WHEN g.unlock_at<=now()" in sql and "t.owner_user_id=%s" in sql and "sender_user_id" not in sql
            return Row([{"id":"greeting","sealed":True,"body":None}])
        raise AssertionError(sql)
    def commit(self):pass

def test_recipient_only_and_sealed_body(monkeypatch):
    conn=Conn()
    assert friends.get_greetings("tree","guest",conn)=={"owner":False,"sent":False,"items":[]}
    result=friends.get_greetings("tree","owner",conn)
    assert result["items"]==[{"id":"greeting","sealed":True,"body":None}]
    monkeypatch.setattr(friends,"reserve_auth",lambda *a:None)
    with pytest.raises(HTTPException) as err:friends.send_greeting("tree",friends.AnonymousGreeting(body="Hello"),"owner",conn)
    assert err.value.status_code==403

def test_one_greeting_per_sender_and_server_unlock(monkeypatch):
    monkeypatch.setattr(friends,"reserve_auth",lambda *a:None)
    conn=Conn()
    data=friends.AnonymousGreeting(body="Happy New Year",sealed=True)
    assert friends.send_greeting("tree",data,"guest",conn)=={"sent":True}
    assert friends.send_greeting("tree",data,"guest",conn)=={"sent":True}
    inserts=[(sql,params) for sql,params in conn.calls if "INSERT INTO friend_greetings" in sql]
    assert len(inserts)==1 and "2027-01-01 00:00:00+05" in inserts[0][0]
    assert friends.get_greetings("tree","guest",conn)["sent"]

def test_missing_migration_is_controlled():
    with pytest.raises(HTTPException) as err:friends.get_greetings("tree","owner",Conn(False))
    assert err.value.status_code==503

@pytest.mark.parametrize("body",[" ","x"*301])
def test_validation(body):
    with pytest.raises(ValidationError):friends.AnonymousGreeting(body=body)
