"""Chat games using standard Telegram callbacks, without HTML widgets."""
import hashlib
import hmac
import json
import logging
import os
import re
import time
from datetime import datetime, timezone
import httpx
from fastapi import APIRouter, HTTPException, Request

router=APIRouter(prefix="/api/bot")
PREFIX="yyg:"
logger=logging.getLogger(__name__)
COPY={
 "uz":("Arçani bezang","Oʻyinçoq qoʻşiş","Qayta boşlaş","Arça tayyor!","Sovğani oçing","Yangi yilingiz muborak!","Yangi yilga qoldi","Yangila","Natija"),
 "ru":("Укрась ёлку","Добавить игрушку","Заново","Ёлка готова!","Открыть подарок","С Новым годом!","До Нового года","Обновить","Результат"),
 "en":("Decorate the tree","Add ornament","Restart","Tree complete!","Open gift","Happy New Year!","Until New Year","Refresh","Score")
}
PATTERN=re.compile(r"yyg:(tree|quiz|card|timer):(uz|ru|en):([0-9]{1,2}):([0-9]{1,2}):(add|reset|open|refresh|[0-2])")

def game_payload(kind,lang,n=0,score=0):
    from backend.telegram_widgets import QUESTIONS
    t=COPY[lang]
    def button(label,action):
        return {"text":label,"callback_data":f"yyg:{kind}:{lang}:{n}:{score}:{action}"}
    rows=[]
    if kind=="tree":
        text="🎄 "+t[0]+"\n\n"+("⭐\n" if n==10 else "")+"🎄\n"+("🔴🟡🔵🎁"[0:0])+" ".join(["🔴","🟡","🔵","🎁","🟢","🟣","🔔","🎀","❄️","⭐"][:n])+f"\n\n{n}/10"
        if n<10: rows.append([button("🎁 "+t[1],"add")])
        else: text+="\n🎉 "+t[3]
    elif kind=="quiz":
        if n==10: text=f"⭐ {t[8]}: {score}/10"
        else:
            q=QUESTIONS[lang][n]
            text=f"❄️ {n+1}/10\n\n{q[0]}\n\n{t[8]}: {score}/{n}"
            for j in range(3):
                i=(j+n+1)%3
                rows.append([button(q[i+1],str(i))])
    elif kind=="card":
        text="🎁 "+(t[5] if n else t[4])
        if not n: rows.append([button(t[4],"open")])
    elif kind=="timer":
        remaining=max(0,int((datetime(2026,12,31,19,tzinfo=timezone.utc)-datetime.now(timezone.utc)).total_seconds()))
        text=f"⏳ {t[6]}\n\n{remaining//86400}d · {remaining//3600%24:02d}:{remaining//60%60:02d}:{remaining%60:02d}"
        rows.append([button(t[7],"refresh")])
    else: raise ValueError("Invalid game")
    if kind!="timer": rows.append([button("🔄 "+t[2],"reset")])
    return {"text":text,"reply_markup":{"inline_keyboard":rows}}

def callback_edit(query):
    if not isinstance(query,dict): return None
    m=query.get("message")
    sender=query.get("from")
    if not isinstance(m,dict) or not isinstance(sender,dict): return None
    chat=m.get("chat",{})
    cid=chat.get("id")
    mid=m.get("message_id")
    if chat.get("type")!="private" or type(cid) is not int or cid<=0 or sender.get("id")!=cid or type(mid) is not int or mid<=0: return None
    data=query.get("data")
    match=PATTERN.fullmatch(data) if isinstance(data,str) else None
    if not match: return None
    kind,lang,n,score,action=match.groups()
    n,score=int(n),int(score)
    if not 0<=score<=n<=10 or (kind!="quiz" and score!=0): return None
    if kind=="card" and n>1 or kind=="timer" and n!=0: return None
    # Only accept a button actually present on the game message.
    keyboard=m.get("reply_markup",{}).get("inline_keyboard",[])
    if not any(b.get("callback_data")==data for row in keyboard for b in row): return None
    if action=="reset" and kind!="timer": n=score=0
    elif kind=="tree" and action=="add" and n<10: n+=1
    elif kind=="quiz" and action in ("0","1","2") and n<10: n+=1;score+=int(action=="0")
    elif kind=="card" and action=="open" and n==0: n=1
    elif kind=="timer" and action=="refresh": pass
    else: return None
    payload={"chat_id":cid,"message_id":mid,**game_payload(kind,lang,n,score)}
    if kind=="tree" and m.get("photo"):
        payload["_tree_count"]=n
        payload["text"]=f"🎄 {COPY[lang][0]} · {n}/10"+("\n🎉 "+COPY[lang][3] if n==10 else "")
    return payload

@router.post("/chat-game-callback")
async def chat_game_callback(request:Request):
    secret=os.getenv("YANGIYIL_CHAT_RELAY_SECRET","")
    token=os.getenv("TELEGRAM_BOT_TOKEN","")
    if os.getenv("VERCEL_ENV")!="production" or len(secret)<32 or not token: raise HTTPException(503,"Unavailable")
    stamp=request.headers.get("x-yy-time","")
    sig=request.headers.get("x-yy-signature","")
    raw=await request.body()
    if not re.fullmatch(r"[0-9]{1,12}",stamp) or abs(time.time()-int(stamp))>60 or len(raw)>16384: raise HTTPException(403,"Forbidden")
    expected=hmac.new(secret.encode(),stamp.encode()+b"."+raw,hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected,sig): raise HTTPException(403,"Forbidden")
    try: payload=callback_edit(json.loads(raw))
    except (ValueError,TypeError,AttributeError): raise HTTPException(400,"Invalid callback") from None
    if not payload: raise HTTPException(400,"Invalid callback")
    try:
        async with httpx.AsyncClient(timeout=5,follow_redirects=False) as client:
            if "_tree_count" in payload:
                from backend.chat_game_art import tree_png
                from starlette.concurrency import run_in_threadpool
                png=await run_in_threadpool(tree_png,payload.pop("_tree_count"))
                fields={"chat_id":str(payload["chat_id"]),"message_id":str(payload["message_id"]),"media":json.dumps({"type":"photo","media":"attach://tree","caption":payload["text"]},ensure_ascii=False),"reply_markup":json.dumps(payload["reply_markup"],ensure_ascii=False)}
                response=await client.post("https://api.telegram.org/bot"+token+"/editMessageMedia",data=fields,files={"tree":("tree.png",png,"image/png")})
            else:
                response=await client.post("https://api.telegram.org/bot"+token+"/editMessageText",json=payload)
        body=response.json()
        unchanged=response.status_code==400 and "message is not modified" in str(body.get("description","")).lower()
        ok=(response.status_code==200 and body.get("ok") is True) or unchanged
        if not ok:
            logger.warning("Chat game edit rejected: status=%s",response.status_code)
        return {"ok":ok}
    except (httpx.HTTPError,ValueError,AttributeError,OSError) as exc:
        logger.warning("Chat game edit failed: error=%s",type(exc).__name__)
        return {"ok":False}
