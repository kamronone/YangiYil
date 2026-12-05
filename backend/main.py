import logging
# Telegram Bot API URLs contain credentials. Never log HTTP transport URLs or headers.
for _logger_name in ('httpx','httpcore'):
    logging.getLogger(_logger_name).setLevel(logging.CRITICAL+1)
    logging.getLogger(_logger_name).disabled=True
from fastapi import FastAPI,Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from backend.security import ApiPrivacyMiddleware
from backend.auth import router as auth_router
from backend.api import router as api_router
from backend.notifications import router as notification_router
from backend.admin import router as admin_router

app=FastAPI(title="YangiYil API",version="3.1.7",docs_url=None,redoc_url=None,openapi_url=None)
app.add_middleware(ApiPrivacyMiddleware)

@app.exception_handler(RequestValidationError)
async def invalid_request(request:Request,exc:RequestValidationError):
    # Never echo raw submitted credentials, letters or invite tokens.
    return JSONResponse({"detail":"Invalid request"},status_code=422,headers={"Cache-Control":"no-store"})

app.include_router(auth_router)
app.include_router(api_router)
# Standalone Passkey login is not exposed in Telegram-only mode.
app.include_router(notification_router)
app.include_router(admin_router)
from backend.broadcasts import router as broadcast_router
app.include_router(broadcast_router)
from backend.friends import router as friends_router
app.include_router(friends_router)
from backend.share_cards import router as share_router
app.include_router(share_router)
from backend.telegram_bot import router as bot_router
app.include_router(bot_router)
from backend.telegram_widgets import router as widgets_router
app.include_router(widgets_router)
from backend.chat_games import router as chat_games_router
app.include_router(chat_games_router)
from backend.cron import router as cron_router
app.include_router(cron_router)

@app.get("/api/health")
@app.get("/health")
def health() -> dict[str,str]:
    return {"status":"ok","service":"yangi-yil","version":"3.1.7"}
