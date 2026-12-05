import pytest
from fastapi import FastAPI,HTTPException
from fastapi.testclient import TestClient
from backend.security import ApiPrivacyMiddleware,reserve_auth

def test_body_limit():
    app=FastAPI()
    app.add_middleware(ApiPrivacyMiddleware,max_body=16)
    @app.post("/api/test")
    def test_endpoint():
        return {"ok":True}
    client=TestClient(app)
    ok=client.post("/api/test",content=b"123")
    assert ok.status_code==200
    assert ok.headers["cache-control"]=="no-store"
    blocked=client.post("/api/test",content=b"x"*17)
    assert blocked.status_code==413
    assert blocked.headers["cache-control"]=="no-store"

class FakeConnection:
    def __init__(self,row): self.row=row
    def execute(self,sql,params): return self
    def fetchone(self): return self.row
    def commit(self): pass

def test_rate_limit():
    reserve_auth("test",FakeConnection({"hits":1}),2)
    with pytest.raises(HTTPException) as err:
        reserve_auth("test",FakeConnection(None),2)
    assert err.value.status_code==429

def test_only_explicit_public_theme_images_can_be_cached():
    from fastapi.responses import Response
    app=FastAPI()
    app.add_middleware(ApiPrivacyMiddleware)
    @app.get("/api/share/theme-art/{theme}")
    def theme(theme:str):
        return Response(b"image",media_type="image/webp",headers={"Cache-Control":"public, max-age=3600"})
    @app.get("/api/private")
    def private():
        return Response(b"private",media_type="image/webp",headers={"Cache-Control":"public, max-age=3600"})
    client=TestClient(app)
    for name in ("newyear","gifts"):
        r=client.get("/api/share/theme-art/"+name)
        assert r.headers["cache-control"]=="public, max-age=3600"
        assert r.headers["x-content-type-options"]=="nosniff"
    assert client.get("/api/share/theme-art/other").headers["cache-control"]=="no-store"
    assert client.get("/api/private").headers["cache-control"]=="no-store"

@pytest.mark.parametrize("status,media,cookie",[(503,"image/webp",False),(200,"application/json",False),(200,"image/webp",True)])
def test_theme_cache_denies_errors_non_images_and_cookies(status,media,cookie):
    from fastapi.responses import Response
    app=FastAPI()
    app.add_middleware(ApiPrivacyMiddleware)
    @app.get("/api/share/theme-art/newyear")
    def theme():
        response=Response(b"test",status_code=status,media_type=media,headers={"Cache-Control":"public, max-age=3600"})
        if cookie: response.set_cookie("session","example")
        return response
    assert TestClient(app).get("/api/share/theme-art/newyear").headers["cache-control"]=="no-store"

def test_only_broadcast_composer_has_larger_body_limit():
    app=FastAPI()
    app.add_middleware(ApiPrivacyMiddleware)
    @app.post("/api/{path:path}")
    def receive(path:str):
        return {"ok":True}
    client=TestClient(app)
    for path in ("/api/admin/broadcasts","/api/admin/broadcasts/test"):
        assert client.post(path,content=b"x"*40000).status_code==200
        assert client.post(path,content=b"x"*300001).status_code==413
    assert client.post("/api/admin/broadcasts/other",content=b"x"*40000).status_code==413
