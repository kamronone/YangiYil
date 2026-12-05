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


def test_two_friends_keep_separate_progress_and_rank(monkeypatch):
    from backend import friends
    from uuid import UUID
    from fastapi import HTTPException
    tid=UUID("00000000-0000-4000-8000-000000000001")
    class Rows:
        def __init__(self,value): self.value=value
        def fetchone(self): return self.value
        def fetchall(self): return self.value
    class Conn:
        def __init__(self):
            self.progress={}
            self.results={}
        def execute(self,sql,params):
            if "SELECT answers,owner_user_id" in sql:
                return Rows({"answers":[0]*10,"owner_user_id":"owner"})
            if "SELECT id,nickname,owner_user_id" in sql:
                return Rows({"id":tid,"nickname":"Owner","is_owner":params[0]=="owner"})
            if "SELECT id,nickname,score" in sql:
                return Rows(sorted(self.results.values(),key=lambda r:-r["score"]))
            if "SELECT score FROM friend_results" in sql or "SELECT id,score" in sql:
                return Rows(self.results.get(params[1]))
            if "SELECT count" in sql:
                assert "participant_user_id IS NOT NULL" in sql
                return Rows({"n":len(self.results)})
            if "INSERT INTO friend_game_progress" in sql:
                self.progress.setdefault(params[1],{"guesses":[],"nickname":params[2],"attempt_id":params[1]+"-attempt"})
                return Rows(None)
            if "SELECT guesses" in sql:
                return Rows(self.progress.get(params[1]))
            if "UPDATE friend_game_progress" in sql:
                self.progress[params[2]]["guesses"]=list(params[0])
                return Rows(None)
            if "INSERT INTO friend_results" in sql:
                assert params[4] not in self.results
                self.results[params[4]]={"id":params[1],"nickname":params[2],"score":params[3]}
                return Rows(None)
            raise AssertionError(sql)
        def commit(self): pass
    monkeypatch.setattr(friends,"reserve_auth",lambda *a:None)
    monkeypatch.setattr(friends,"avatars_enabled",lambda:False)
    conn=Conn()
    for user in ("alice","bob"):
        assert friends.game_start(tid,friends.GameStart(nickname=user),user,conn)["answered"]==0
    for q in range(10):
        a=friends.game_answer(tid,friends.GameAnswer(question=q,choice=0),"alice",conn)
        b=friends.game_answer(tid,friends.GameAnswer(question=q,choice=1),"bob",conn)
        assert a["correct"]==q+1 and b["correct"]==0
        assert set(a)=={"answered","correct","feedback","complete"}
    assert a["complete"] and b["complete"]
    for user,score,rank in (("alice",10,1),("bob",0,2)):
        v=friends.read_tree(conn,tid,user)
        assert v["my_score"]==score and v["my_rank"]==rank
        assert not v["is_owner"] and "answers" not in v
    owner=friends.read_tree(conn,tid,"owner")
    assert owner["is_owner"] and owner["my_score"] is None
    assert [r["score"] for r in owner["results"]]==[10,0]
    assert len(conn.results)==2
    with pytest.raises(HTTPException) as err:
        friends.game_start(tid,friends.GameStart(nickname="Owner"),"owner",conn)
    assert err.value.status_code==403

def test_status_requires_friend_game_migration():
    from backend import friends
    from fastapi import HTTPException
    class Conn:
        def __init__(self,ready): self.ready=ready
        def execute(self,sql):
            assert "friend_game_progress" in sql and "guesses" in sql
            return self
        def fetchone(self): return {"ready":self.ready}
    assert friends.friends_status(Conn(True))=={"status":"ready"}
    with pytest.raises(HTTPException) as err:
        friends.friends_status(Conn(False))
    assert err.value.status_code==503


def test_retry_preserves_first_result_and_is_resumable(monkeypatch):
    from backend import friends
    from fastapi import HTTPException
    class Row:
        def __init__(self,value): self.value=value
        def fetchone(self): return self.value
    class Conn:
        first={"id":"result","score":7}
        progress=None
        def execute(self,sql,params):
            if "SELECT answers,owner_user_id" in sql: return Row({"answers":[0]*10,"owner_user_id":"owner","theme":"classic"})
            if "SELECT id,score FROM friend_results" in sql: return Row(self.first if params[1]=="guest" else None)
            if "INSERT INTO friend_quiz_retries" in sql:
                if self.progress is None: self.progress={"guesses":[],"score":None}
                return Row(None)
            if "SELECT guesses,score FROM friend_quiz_retries" in sql: return Row(self.progress)
            if "UPDATE friend_quiz_retries" in sql:
                self.progress={"guesses":list(params[0]),"score":params[1]}
                return Row(None)
            raise AssertionError(sql)
        def commit(self): pass
    monkeypatch.setattr(friends,"reserve_auth",lambda *a:None)
    conn=Conn()
    with pytest.raises(HTTPException) as err:
        friends.retry_answer("tree",friends.GameAnswer(question=0,choice=0),"guest",conn)
    assert err.value.status_code==409
    assert friends.retry_start("tree","guest",conn)["answered"]==0
    for i in range(10):
        result=friends.retry_answer("tree",friends.GameAnswer(question=i,choice=0),"guest",conn)
        assert friends.retry_start("tree","guest",conn)==result
        assert conn.first["score"]==7
    assert result["complete"] and conn.progress["score"]==10
    assert friends.retry_answer("tree",friends.GameAnswer(question=9,choice=0),"guest",conn)==result
    for user in ("owner","other"):
        with pytest.raises(HTTPException): friends.retry_start("tree",user,conn)
    conn.first["score"]=10
    with pytest.raises(HTTPException): friends.retry_start("tree","guest",conn)

def test_retry_scores_only_visible_to_owner_and_participant(monkeypatch):
    from backend import friends
    class Row:
        def __init__(self,value): self.value=value
        def fetchone(self): return self.value
        def fetchall(self): return self.value
    class Conn:
        def execute(self,sql,params):
            if "SELECT id,nickname,owner_user_id" in sql: return Row({"id":"tree","nickname":"Owner","theme":"classic","is_owner":params[0]=="owner"})
            if "SELECT id,nickname,score" in sql: return Row([{"id":"mine","nickname":"Guest","score":7,"retry_score":10}])
            if "SELECT id,score" in sql: return Row({"id":"mine","score":7,"retry_score":10} if params[1]=="guest" else None)
            raise AssertionError(sql)
    monkeypatch.setattr(friends,"avatars_enabled",lambda:False)
    owner=friends.read_tree(Conn(),"tree","owner")
    assert owner["results"][0]["attempt_scores"]==[7,10] and owner["results"][0]["score"]==10
    guest=friends.read_tree(Conn(),"tree","guest")
    assert guest["my_score"]==10 and guest["my_attempt_scores"]==[7,10] and not guest["my_can_retry"]
    other=friends.read_tree(Conn(),"tree","other")
    assert "attempt_scores" not in other["results"][0] and "retry_score" not in other["results"][0]

def test_theme_and_gift_validation():
    from backend.friends import CreateTree, GiftVote
    assert CreateTree(nickname="Owner",answers=[0]*10).theme=="classic"
    assert CreateTree(nickname="Owner",theme="newyear",answers=[1]*10).theme=="newyear"
    assert CreateTree(nickname="Owner",theme="gifts",gift_options=[" Book ","Tea"]).gift_options==["Book","Tea"]
    for bad in ([],["one"],["Book","book"],["a","b","c","d","e"]):
        with pytest.raises(ValidationError):
            CreateTree(nickname="Owner",theme="gifts",gift_options=bad)
    with pytest.raises(ValidationError):
        CreateTree(nickname="Owner",theme="gifts",answers=[0]*10,gift_options=["A","B"])
    with pytest.raises(ValidationError):
        GiftVote(choice=True)

def test_gift_vote_is_idempotent_and_owner_cannot_vote(monkeypatch):
    from backend import friends
    from fastapi import HTTPException
    from uuid import UUID
    tid=UUID("00000000-0000-4000-8000-000000000001")
    class Row:
        def __init__(self,value): self.value=value
        def fetchone(self): return self.value
    class Conn:
        def __init__(self): self.votes={}
        def execute(self,sql,params):
            if "SELECT owner_user_id,theme,gift_options" in sql: return Row({"owner_user_id":"owner","theme":"gifts","gift_options":["Book","Tea"]})
            if "SELECT gift_choice" in sql: return Row(self.votes.get(params[1]))
            if "SELECT count" in sql: return Row({"n":len(self.votes)})
            if "SELECT display_name" in sql: return Row({"display_name":"Guest"})
            if "INSERT INTO friend_results" in sql:
                self.votes[params[2]]={"gift_choice":params[3]};return Row(None)
            raise AssertionError(sql)
        def commit(self): pass
    monkeypatch.setattr(friends,"reserve_auth",lambda *a:None)
    conn=Conn()
    for _ in range(2): assert friends.choose_gift(tid,friends.GiftVote(choice=0),"guest",conn)=={"choice":0}
    assert len(conn.votes)==1
    for user,choice,status in (("guest",1,409),("owner",0,403),("other",2,422)):
        with pytest.raises(HTTPException) as err:
            friends.choose_gift(tid,friends.GiftVote(choice=choice),user,conn)
        assert err.value.status_code==status

def test_game_lock_scope_and_no_redundant_result_lookup(monkeypatch):
    from backend import friends
    class Conn:
        queries=[]
        def execute(self,sql,params):
            self.queries.append(sql)
            if "SELECT answers,owner_user_id" in sql:self.row={"answers":[0]*10,"owner_user_id":"owner","theme":"classic"}
            elif "SELECT guesses,nickname" in sql:self.row={"guesses":[],"nickname":"Guest","attempt_id":"attempt"}
            elif "UPDATE friend_game_progress" in sql:self.row=None
            else:raise AssertionError(sql)
            return self
        def fetchone(self):return self.row
        def commit(self):pass
    monkeypatch.setattr(friends,"reserve_auth",lambda *a:None)
    conn=Conn()
    result=friends.game_answer("tree",friends.GameAnswer(question=0,choice=0),"guest",conn)
    assert result["answered"]==1
    assert conn.queries[0].endswith("FOR KEY SHARE")
    assert conn.queries[1].endswith("FOR UPDATE")
    assert len(conn.queries)==3
