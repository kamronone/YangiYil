import pytest
from pydantic import ValidationError
from fastapi import HTTPException
from backend import friends
class Row:
    def __init__(self,v):self.v=v
    def fetchone(self):return self.v
    def fetchall(self):return self.v
class Conn:
    def __init__(self,ready=True):self.ready=ready
    def execute(self,sql,params=()):
        if "to_regclass" in sql:return Row({"ready":self.ready})
        if "SELECT id,title,owner_user_id" in sql:return Row({"id":"tree","title":"Family","owner":params[0]=="owner"})
        if "SELECT id,nickname,kind,body" in sql:
            assert "participant_user_id=%s AS mine" in sql
            return Row([{"id":"o","nickname":"Guest","kind":"star","body":"Happy","mine":False}])
        if "DELETE FROM shared_trees" in sql:
            assert "owner_user_id=%s" in sql
            return Row(None)
        raise AssertionError(sql)
def test_shared_view_has_no_account_ids():
    result=friends.get_shared("tree","guest",Conn())
    assert not result["owner"] and result["items"][0]["kind"]=="star"
    assert "owner_user_id" not in result and "participant_user_id" not in result["items"][0]
def test_missing_schema_and_nonowner_delete():
    with pytest.raises(HTTPException) as e:friends.get_shared("tree","guest",Conn(False))
    assert e.value.status_code==503
    with pytest.raises(HTTPException) as e:friends.delete_shared("tree","guest",Conn())
    assert e.value.status_code==404
def test_ornament_validation():
    with pytest.raises(ValidationError):friends.SharedOrnament(nickname=" ",kind="star")
    with pytest.raises(ValidationError):friends.SharedOrnament(nickname="A",kind="script")
    with pytest.raises(ValidationError):friends.SharedOrnament(nickname="A",kind="heart",body="x"*161)
