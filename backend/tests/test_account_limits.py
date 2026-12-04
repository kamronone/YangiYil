from types import SimpleNamespace
from uuid import UUID
import pytest
from fastapi import HTTPException
from backend.auth import account_budget
from backend.api import ensure_membership_capacity

class Connection:
    def __init__(self,row): self.row=row; self.calls=[]
    def execute(self,sql,params): self.calls.append((sql,params)); return self
    def fetchone(self): return self.row
    def commit(self): pass

def test_rate_scope_is_account_bound_and_not_request_path():
    user=UUID(int=1)
    conn=Connection({"hits":1})
    account_budget(SimpleNamespace(method="GET"),user,conn)
    assert conn.calls[-1][1]==("account:"+str(user)+":read",180)
    account_budget(SimpleNamespace(method="POST"),user,conn)
    assert conn.calls[-1][1]==("account:"+str(user)+":write",60)

def test_membership_limit():
    ensure_membership_capacity(Connection({"n":49}),UUID(int=1))
    with pytest.raises(HTTPException) as exc:
        ensure_membership_capacity(Connection({"n":50}),UUID(int=1))
    assert exc.value.status_code==409
