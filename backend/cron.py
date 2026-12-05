"""Vercel Cron entrypoint. Production-only, authenticated, disabled by default."""
import os
import hmac
from fastapi import APIRouter, HTTPException, Request
from backend.notification_worker import run_once

router=APIRouter(prefix="/api/internal")

@router.get("/notifications")
def notifications_cron(request:Request):
    secret=os.environ.get("CRON_SECRET","")
    supplied=request.headers.get("authorization","")
    if len(secret)<32 or not hmac.compare_digest(supplied.encode(),("Bearer "+secret).encode()):
        raise HTTPException(401,"Unauthorized")
    if os.environ.get("VERCEL_ENV")!="production":
        return {"enabled":False,"processed":0,"mode":"preview_blocked"}
    if os.environ.get("NOTIFICATIONS_ENABLED")!="true":
        return {"enabled":False,"processed":0}
    return run_once(max_jobs=100,seconds=40)

@router.get("/broadcasts")
def broadcasts_cron(request:Request):
    secret=os.environ.get("CRON_SECRET","")
    supplied=request.headers.get("authorization","")
    if len(secret)<32 or not hmac.compare_digest(supplied.encode(),("Bearer "+secret).encode()):
        raise HTTPException(401,"Unauthorized")
    if os.environ.get("VERCEL_ENV")!="production":
        return {"enabled":False,"processed":0,"mode":"preview_blocked"}
    from backend.broadcasts import run_scheduled
    return run_scheduled(max_jobs=60,seconds=40)
