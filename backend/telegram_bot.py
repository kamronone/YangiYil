"""Opt-in Telegram webhook for YangiYil Friends. No outgoing calls during setup."""
import hmac
import os
import re
from uuid import UUID
from urllib.parse import urlsplit
from fastapi import APIRouter, HTTPException, Request
from backend.db import connection

router=APIRouter(prefix="/api/bot")
BOT_NAME=re.compile(r"[A-Za-z0-9_]{5,29}bot",re.I)
SECRET=re.compile(r"[A-Za-z0-9_-]{32,256}")
COPY={
 "uz":("YangiYil 2027! Doʻstlaringiz bilan bayramni kutib oling.","Ilovani ochish","archasiga taklif qiladi! Siz uni qanchalik yaxshi bilasiz?","Testni boshlash"),
 "ru":("YangiYil 2027! Встречайте праздник вместе с друзьями.","Открыть приложение","приглашает на свою ёлку! Насколько хорошо вы знаете друг друга?","Пройти тест"),
 "en":("YangiYil 2027! Celebrate with your friends.","Open app","invites you to their tree! How well do you know them?","Take the quiz")
}
def tree_id(value):
    if not isinstance(value,str) or not value.startswith("friends_"): return None
    try:
        v=UUID(value[8:])
        return v if str(v)==value[8:].lower() else None
    except ValueError: return None
def locale(user):
    lang=str(user.get("language_code","uz")).split("-")[0]
    return lang if lang in COPY else "uz"
def config():
    secret=os.getenv("TELEGRAM_WEBHOOK_SECRET","")
    bot=os.getenv("TELEGRAM_BOT_USERNAME","").removeprefix("@")
    origin=os.getenv("YANGIYIL_PUBLIC_ORIGIN","").rstrip("/")
    url=urlsplit(origin)
    if os.getenv("TELEGRAM_WEBHOOK_ENABLED")!="true" or not SECRET.fullmatch(secret) or not BOT_NAME.fullmatch(bot) or url.scheme!="https" or not url.hostname or url.username or url.password or url.path or url.query or url.fragment:
        raise HTTPException(503,"Bot not configured")
    return secret,bot,origin
def deep_link(bot,tid=None):
    return "https://t.me/"+bot+"?startapp"+("=friends_"+str(tid) if tid else "")
def invitation(bot,origin,tid,nickname,lang):
    _,_,suffix,button=COPY[lang]
    link=deep_link(bot,tid)
    title=nickname+" · YangiYil"
    return {"type":"article","id":str(tid),"title":title,"description":suffix,
        "thumbnail_url":origin+"/icon-192.png","thumbnail_width":192,"thumbnail_height":192,
        "input_message_content":{"message_text":nickname+" "+suffix,"link_preview_options":{"is_disabled":True}},
        "reply_markup":{"inline_keyboard":[[{"text":button,"url":link}]]}}
def start_reply(message,bot):
    chat=message.get("chat",{})
    if chat.get("type")!="private" or type(chat.get("id")) is not int: return None
    text=message.get("text","")
    if not isinstance(text,str): return None
    parts=text.split(maxsplit=1)
    if not parts or parts[0] not in ("/start","/start@"+bot): return None
    tid=tree_id(parts[1]) if len(parts)>1 else None
    welcome,button,_,_=COPY[locale(message.get("from",{}))]
    return {"method":"sendMessage","chat_id":chat["id"],"text":welcome,"reply_markup":{"inline_keyboard":[[{"text":button,"url":deep_link(bot,tid)}]]}}
def lookup_invitation(tid):
    # The public UUID is already a share capability. Only nickname is selected.
    gen=connection()
    conn=next(gen)
    try:
        return conn.execute("SELECT nickname FROM friend_trees WHERE id=%s AND owner_user_id IS NOT NULL",(tid,)).fetchone()
    finally:
        gen.close()
@router.post("/webhook")
async def webhook(request:Request):
    secret,bot,origin=config()
    supplied=request.headers.get("X-Telegram-Bot-Api-Secret-Token","")
    if not hmac.compare_digest(secret.encode(),supplied.encode()):
        raise HTTPException(403,"Forbidden")
    try: update=await request.json()
    except ValueError: raise HTTPException(400,"Invalid update") from None
    if not isinstance(update,dict): raise HTTPException(400,"Invalid update")
    query=update.get("inline_query")
    if isinstance(query,dict) and isinstance(query.get("id"),str):
        tid=tree_id(query.get("query"))
        results=[]
        if tid:
            from starlette.concurrency import run_in_threadpool
            row=await run_in_threadpool(lookup_invitation,tid)
            if row: results.append(invitation(bot,origin,tid,row["nickname"],locale(query.get("from",{}))))
        return {"method":"answerInlineQuery","inline_query_id":query["id"],"results":results,"cache_time":0,"is_personal":True}
    message=update.get("message")
    if isinstance(message,dict):
        reply=start_reply(message,bot)
        if reply: return reply
    return {"ok":True}
