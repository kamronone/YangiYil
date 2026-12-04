import pytest
from pydantic import ValidationError
from backend.friends import Quiz,score_answers
def test_scores():
    assert score_answers([0]*10,[0]*10)==10
    assert score_answers([0]*10,[1]*10)==0
    assert score_answers([0]*10,[0]*7+[1]*3)==7
@pytest.mark.parametrize("answers",[[0]*9,[4]*10,[True]*10,["0"]*10])
def test_invalid_answers(answers):
    with pytest.raises(ValidationError): Quiz(nickname="Friend",answers=answers)
def test_empty_name():
    with pytest.raises(ValidationError): Quiz(nickname="  ",answers=[0]*10)

def test_attempt_scores_owner_answers_and_preserves_first_attempt(monkeypatch):
    from backend import friends
    from uuid import UUID
    from fastapi import HTTPException
    tid=UUID("00000000-0000-4000-8000-000000000001")
    attempt_id=UUID("00000000-0000-4000-8000-000000000002")
    expected=[0,1,2,3,0,1,2,3,0,1]
    actual=[0,1,2,3,0,1,2,0,1,2]
    class Row:
        def __init__(self,row): self.row=row
        def fetchone(self): return self.row
    class Conn:
        saved=None
        def execute(self,sql,params):
            if "SELECT answers,owner_user_id" in sql: return Row({"answers":expected,"owner_user_id":"owner"})
            if "SELECT id,score" in sql: return Row(self.saved)
            if "SELECT 1 FROM friend_game_progress" in sql: return Row(None)
            if "SELECT count" in sql: return Row({"n":0})
            if "INSERT INTO friend_results" in sql:
                assert params[-1]=="guest"
                self.saved={"id":attempt_id,"score":params[3]}
                return Row(self.saved)
            raise AssertionError(sql)
        def commit(self): pass
    monkeypatch.setattr(friends,"reserve_auth",lambda *a:None)
    monkeypatch.setattr(friends,"avatars_enabled",lambda:False)
    conn=Conn()
    data=friends.Attempt(nickname="Friend",answers=actual,attempt_id=attempt_id)
    assert friends.attempt(tid,data,"guest",conn)["score"]==7
    assert friends.attempt(tid,friends.Attempt(nickname="Friend",answers=expected,attempt_id=attempt_id),"guest",conn)["score"]==7
    with pytest.raises(HTTPException) as err:
        friends.attempt(tid,data,"owner",conn)
    assert err.value.status_code==403

def test_guest_rank_and_score_without_owner_answer_leak(monkeypatch):
    from backend import friends
    class Row:
        def __init__(self,value): self.value=value
        def fetchone(self): return self.value
        def fetchall(self): return self.value
    class Conn:
        def execute(self,sql,params):
            assert "answers" not in sql
            if "SELECT id,nickname,owner_user_id" in sql: return Row({"id":"tree","nickname":"Owner","is_owner":False})
            if "SELECT id,nickname,score" in sql: return Row([{"id":"first","nickname":"A","score":10},{"id":"mine","nickname":"B","score":0}])
            if "SELECT id,score" in sql: return Row({"id":"mine","score":0})
            raise AssertionError(sql)
    monkeypatch.setattr(friends,"avatars_enabled",lambda:False)
    v=friends.read_tree(Conn(),"tree","guest")
    assert v["my_score"]==0 and v["my_rank"]==2 and v["my_result_id"]=="mine"
    assert "answers" not in v

def test_climb_game_commits_each_guess_and_final_score(monkeypatch):
    from backend import friends
    from uuid import UUID
    from fastapi import HTTPException
    tid=UUID("00000000-0000-4000-8000-000000000001")
    aid=UUID("00000000-0000-4000-8000-000000000002")
    class Row:
        def __init__(self,value): self.value=value
        def fetchone(self): return self.value
    class Conn:
        def __init__(self): self.progress=None;self.result=None
        def execute(self,sql,params):
            if "SELECT answers,owner_user_id" in sql: return Row({"answers":[0,1,2,3,0,1,2,3,0,1],"owner_user_id":"owner"})
            if "SELECT score FROM friend_results" in sql: return Row(self.result)
            if "SELECT count" in sql: return Row({"n":0})
            if "INSERT INTO friend_game_progress" in sql:
                if self.progress is None: self.progress={"guesses":[],"nickname":params[2],"attempt_id":aid}
                return Row(None)
            if "SELECT guesses" in sql: return Row(self.progress)
            if "UPDATE friend_game_progress" in sql: self.progress["guesses"]=list(params[0]);return Row(None)
            if "INSERT INTO friend_results" in sql:
                assert self.result is None
                self.result={"score":params[3]};return Row(None)
            if "SELECT id,score" in sql: return Row(None)
            if "SELECT 1 FROM friend_game_progress" in sql: return Row({"exists":True})
            raise AssertionError(sql)
        def commit(self): pass
    monkeypatch.setattr(friends,"reserve_auth",lambda *a:None)
    conn=Conn()
    assert friends.game_start(tid,friends.GameStart(nickname="Guest"),"guest",conn)["answered"]==0
    first=friends.GameAnswer(question=0,choice=0)
    assert friends.game_answer(tid,first,"guest",conn)=={"answered":1,"correct":1,"feedback":[True],"complete":False}
    assert friends.game_answer(tid,first,"guest",conn)["answered"]==1
    for q,v in [(0,1),(2,0)]:
        with pytest.raises(HTTPException) as e: friends.game_answer(tid,friends.GameAnswer(question=q,choice=v),"guest",conn)
        assert e.value.status_code==409
    with pytest.raises(HTTPException) as e: friends.attempt(tid,friends.Attempt(nickname="Guest",answers=[0]*10,attempt_id=aid),"guest",conn)
    assert e.value.status_code==409
    for q,v in enumerate([1,2,3,0,1,2,0,1,2],1):
        result=friends.game_answer(tid,friends.GameAnswer(question=q,choice=v),"guest",conn)
    assert result["complete"] and result["correct"]==7 and conn.result["score"]==7
    assert friends.game_answer(tid,friends.GameAnswer(question=9,choice=2),"guest",conn)==result
    assert friends.game_start(tid,friends.GameStart(nickname="Guest"),"guest",conn)["complete"]
    with pytest.raises(HTTPException) as e: friends.game_start(tid,friends.GameStart(nickname="Owner"),"owner",conn)
    assert e.value.status_code==403
