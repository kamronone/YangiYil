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
