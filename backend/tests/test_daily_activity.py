import pytest
from pydantic import ValidationError
from backend.api import DailyVisit,daily_visit
from backend.admin import growth
class Row:
    def __init__(self,value):self.value=value
    def fetchone(self):return self.value
class Conn:
    def __init__(self,ready=True):self.ready=ready;self.calls=[]
    def execute(self,sql,params=()):
        self.calls.append((sql,params))
        if "to_regclass" in sql:return Row({"ready":self.ready})
        if "WITH bounds" in sql:return Row({"visitors":3,"returning":1})
        return Row(None)
    def commit(self):pass
def test_daily_visit_is_bounded_and_idempotent():
    c=Conn()
    daily_visit(DailyVisit(section="friends",source="friend_invite"),"user",c)
    writes=[(sql,p) for sql,p in c.calls if "INSERT" in sql]
    assert len(writes)==1
    assert all("ON CONFLICT DO NOTHING" in sql and p[1]=="user" for sql,p in writes)
    assert writes[0][1][2]==["section:friends","source:friend_invite"]
    assert any("DELETE FROM daily_activity" in sql for sql,p in c.calls)
def test_missing_migration_does_not_write():
    c=Conn(False)
    daily_visit(DailyVisit(section="home"),"user",c)
    assert len(c.calls)==1
    assert growth("7","admin",c)=={"available":False,"period":7}
def test_growth_and_validation():
    assert growth("30","admin",Conn())["visitors"]==3
    with pytest.raises(ValidationError):DailyVisit(section="admin")
    with pytest.raises(ValidationError):DailyVisit(section="home",source="raw-invitation-id")
