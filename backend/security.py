"""Shared API limits and privacy protections."""
import os
import re
from fastapi import Depends, HTTPException, Request
from starlette.responses import JSONResponse
from backend.db import connection

AUTH_LIMITS={
 "/api/auth/telegram":60,
 "/api/auth/passkeys/login/options":120,
 "/api/auth/passkeys/login/verify":60,
 "/api/auth/passkeys/register/options":60,
 "/api/auth/passkeys/register/verify":60,
}

def reserve_auth(scope,conn,limit):
    row=conn.execute("""INSERT INTO auth_rate_buckets(scope,bucket,hits)
       VALUES (%s,date_trunc('minute',now()),1)
       ON CONFLICT(scope,bucket) DO UPDATE SET hits=auth_rate_buckets.hits+1
       WHERE auth_rate_buckets.hits<%s RETURNING hits""",(scope,limit)).fetchone()
    conn.commit()
    if row is None:
        raise HTTPException(429,"Too many requests",headers={"Retry-After":"60"})

def auth_budget(request:Request,conn=Depends(connection)):
    scope=request.url.path
    if scope in AUTH_LIMITS:
        reserve_auth(scope,conn,AUTH_LIMITS[scope])

class ApiPrivacyMiddleware:
    """Limit actual received API body, including chunked requests."""
    def __init__(self,app,max_body=32768):
        self.app=app
        self.max_body=max_body
    async def __call__(self,scope,receive,send):
        if scope["type"]!="http" or not scope["path"].startswith("/api/"):
            await self.app(scope,receive,send)
            return
        async def private_send(event):
            if event["type"]=="http.response.start":
                original=event.get("headers",[])
                headers=[(k,v) for k,v in original if k.lower() not in (b"cache-control",b"x-content-type-options")]
                # Only finite deterministic, anonymous raster variants may opt in.
                # All account data, errors, signed invitation photos and other API responses stay private.
                cacheable=(scope["method"] in ("GET","HEAD")
                    and scope["path"] in ("/api/share/theme-art/newyear","/api/share/theme-art/gifts")
                    and event["status"]==200
                    and not any(k.lower()==b"set-cookie" for k,v in original)
                    and any(k.lower()==b"content-type" and v==b"image/webp" for k,v in original)
                    and any(k.lower()==b"cache-control" and v==b"public, max-age=3600" for k,v in original))
                story_cacheable=(scope["method"] in ("GET","HEAD")
                    and re.fullmatch(r"/api/share/story-art/(uz|ru|en)/(classic|newyear|gifts)",scope["path"])
                    and re.fullmatch(rb"(?:score=(?:[0-9]|10))?",scope.get("query_string",b""))
                    and event["status"]==200
                    and not any(k.lower()==b"set-cookie" for k,v in original)
                    and any(k.lower()==b"content-type" and v==b"image/jpeg" for k,v in original)
                    and any(k.lower()==b"cache-control" and v==b"public, max-age=86400" for k,v in original))
                policy=b"public, max-age=86400" if story_cacheable else b"public, max-age=3600" if cacheable else b"no-store"
                event={**event,"headers":headers+[(b"cache-control",policy),(b"x-content-type-options",b"nosniff")]}
            await send(event)
        if scope["method"] in ("POST","PUT","PATCH","DELETE"):
            # Only the two admin composer endpoints accept a bounded encoded JPEG.
            max_body=300000 if scope["method"]=="POST" and scope["path"] in ("/api/admin/broadcasts","/api/admin/broadcasts/test") else self.max_body
            body=bytearray()
            while True:
                event=await receive()
                if event["type"]=="http.disconnect":
                    return
                body.extend(event.get("body",b""))
                if len(body)>max_body:
                    await JSONResponse({"detail":"Request too large"},status_code=413)(scope,receive,private_send)
                    return
                if not event.get("more_body",False):
                    break
            consumed=False
            async def replay():
                nonlocal consumed
                if not consumed:
                    consumed=True
                    return {"type":"http.request","body":bytes(body),"more_body":False}
                return await receive()
            await self.app(scope,replay,private_send)
        else:
            await self.app(scope,receive,private_send)
