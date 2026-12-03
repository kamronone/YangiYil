from fastapi import FastAPI
from backend.auth import router as auth_router
from backend.api import router as api_router
from backend.passkeys import router as passkey_router
from backend.notifications import router as notification_router
from backend.admin import router as admin_router

app=FastAPI(title="YangiYil API",version="1.0.0")
@app.middleware("http")
async def private_response(request,call_next):
    response=await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"]="no-store"
    return response

app.include_router(auth_router)
app.include_router(api_router)
app.include_router(passkey_router)
app.include_router(notification_router)
app.include_router(admin_router)

@app.get("/health")
def health() -> dict[str,str]:
    return {"status":"ok","service":"yangi-yil","version":"1.0.0"}
