from fastapi import FastAPI
from backend.auth import router as auth_router
from backend.api import router as api_router

app=FastAPI(title="YangiYil API",version="0.4.0")
app.include_router(auth_router)
app.include_router(api_router)

@app.get("/health")
def health() -> dict[str,str]:
    return {"status":"ok","service":"yangi-yil","version":"0.4.0"}
