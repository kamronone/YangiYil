"""Opt-in Telegram webhook for YangiYil Friends. No outgoing calls during setup."""
import hmac
import os
import re
from uuid import UUID
from urllib.parse import urlsplit
from fastapi import APIRouter, HTTPException, Request
from backend.db import sync_connection

router=APIRouter(prefix="/api/bot")
BOT_NAME=re.compile(r"[A-Za-z0-9_]{2,29}bot",re.I)
SECRET=re.compile(r"[A-Za-z0-9_-]{32,256}")
COPY={
 "uz":("YangiYil 2027! Doʻstlaringiz bilan bayramni kutib oling.","Ilovani oçiş","arçasiga taklif qiladi! Siz uni qançalik yaxşi bilasiz?","Testni boşlaş"),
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
    if not isinstance(user,dict): return "uz"
    lang=str(user.get("language_code","uz")).split("-")[0]
    return lang if lang in COPY else "uz"
def config():
    secret=os.getenv("TELEGRAM_WEBHOOK_SECRET","")
    bot=os.getenv("TELEGRAM_BOT_USERNAME","").removeprefix("@")
    origin=os.getenv("YANGIYIL_PUBLIC_ORIGIN","").rstrip("/")
    if not origin and os.getenv("VERCEL_ENV")=="preview":
        host=os.getenv("VERCEL_URL","")
        if re.fullmatch(r"[a-z0-9-]+\.vercel\.app",host):
            origin="https://"+host
    try:
        url=urlsplit(origin)
        port=url.port
    except ValueError:
        raise HTTPException(503,"Bot not configured") from None
    if os.getenv("TELEGRAM_WEBHOOK_ENABLED")!="true" or not SECRET.fullmatch(secret) or not BOT_NAME.fullmatch(bot) or url.scheme!="https" or not url.hostname or url.username or url.password or url.path or url.query or url.fragment or port not in (None,443):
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
        "reply_markup":{"inline_keyboard":[[{"text":button,"url":link,"style":"success"}]]}}
COMMANDS={
    "start":("YangiYilʼni işga tuşiriş","Открыть YangiYil","home"),
    "archa":("Tilaklar arçasini bezaş","Украсить ёлку желаний","tree"),
    "dostlar":("Doʻstlar arçasi","Ёлка друзей","friends"),
    "santa":("Maxfiy Qorbobo","Тайный Санта","santa"),
    "advent":("Kunlik topşiriqlar","Ежедневные задания","advent"),
    "kapsula":("Vaqt kapsulasi","Капсула времени","capsule"),
    "oyinlar":("Yangi yil oʻyinlari","Новогодние игры","games"),
    "tabrik":("Tabriknoma yaratiş","Создать открытку","cards"),
    "card":("Tabriknoma yaratiş","Создать открытку","cards"),
    "bashorat":("2027-yil başorati","Предсказание на 2027 год","predictions"),
    "help":("Yordam","Помощь","home"),
}
QUICK_COMMANDS=[["🎄 Tilaklar arçasi","🎄 Ёлка желаний","tree"],["🧩 Doʻstlik testi","🧩 Тест для друзей","friends"],["🎁 Qurʼa taşlaş","🎁 Жеребьёвка","santa"],["📅 Kunlik sovğalar","📅 Ежедневные задания","advent"],["💌 Tabriknoma yaratiş","💌 Создать открытку","cards"]]

def start_reply(message,bot):
    chat=message.get("chat",{})
    if not isinstance(chat,dict) or chat.get("type")!="private" or type(chat.get("id")) is not int or chat["id"]<=0: return None
    text=message.get("text","")
    if not isinstance(text,str): return None
    parts=text.split(maxsplit=1)
    if not parts or not parts[0].startswith("/"): return None
    command,sep,mention=parts[0][1:].partition("@")
    if sep and mention.lower()!=bot.lower(): return None
    if command not in COMMANDS: return None
    lang="ru" if locale(message.get("from",{}))=="ru" else "uz"
    welcome,button,_,_=COPY[lang]
    uz,ru,page=COMMANDS[command]
    tid=tree_id(parts[1]) if command=="start" and len(parts)>1 else None
    link=deep_link(bot,tid) if command in ("start","help") else deep_link(bot)+"=page_"+page
    if command=="help":
        welcome="YangiYil buyruqlari:" if lang=="uz" else "Команды YangiYil:"
        welcome+="\n"+"\n".join("/"+key+" - "+(v[0] if lang=="uz" else v[1]) for key,v in COMMANDS.items())
    elif command!="start":
        welcome=uz if lang=="uz" else ru
    rows=[[{"text":button,"url":link,"style":"success"}]]
    if command=="start" and len(parts)==1:
        quick=[{"text":uz_label if lang=="uz" else ru_label,"url":deep_link(bot)+"=page_"+target} for uz_label,ru_label,target in QUICK_COMMANDS]
        rows.extend([quick[:2],quick[2:4],quick[4:]])
    return {"method":"sendMessage","chat_id":chat["id"],"text":welcome,"reply_markup":{"inline_keyboard":rows}}
def lookup_invitation(tid):
    # The public UUID is already a share capability. Only nickname is selected.
    with sync_connection() as conn:
        return conn.execute("SELECT nickname FROM friend_trees WHERE id=%s AND owner_user_id IS NOT NULL",(tid,)).fetchone()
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
