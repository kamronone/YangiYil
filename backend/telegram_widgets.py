"""Bot API 10.4 widgets: independent, private, user-requested holiday activities."""
import json
import logging
import os
import re
import zlib
import time
from pathlib import Path
from threading import Lock
from typing import Literal
import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.auth import current_user, account_budget, configured_bot_username
from backend.db import connection
from backend.security import reserve_auth

router=APIRouter(prefix="/api/telegram")
logger=logging.getLogger(__name__)
ORIGIN="https://yangiyil-preview.vercel.app"
COPY={
 "uz":{"tree":"Arçani bezang","quiz":"Bayram testi","timer":"Yangi yilga qoldi","card":"Yangi yilingiz muborak!","poll":"Qişki savol","open":"Ilovani oçiş","reset":"Qayta boşlaş","next":"Keyingi","finish":"Natija","days":"kun","hours":"soat","minutes":"daqiqa","seconds":"soniya","question":"Savol","correct":"Toʻğri!","wrong":"Notoʻğri","local":"Mahalliy oʻyin, umumiy reytingsiz","gift":"Sovğani oçing"},
 "ru":{"tree":"Укрась ёлку","quiz":"Праздничная викторина","timer":"До Нового года","card":"С Новым годом!","poll":"Зимний вопрос","open":"Открыть приложение","reset":"Заново","next":"Далее","finish":"Результат","days":"дн.","hours":"ч.","minutes":"мин.","seconds":"сек.","question":"Вопрос","correct":"Правильно!","wrong":"Неверно","local":"Локальная игра, без общего рейтинга","gift":"Открой подарок"},
 "en":{"tree":"Decorate the tree","quiz":"Holiday quiz","timer":"Until New Year","card":"Happy New Year!","poll":"Winter question","open":"Open app","reset":"Restart","next":"Next","finish":"Score","days":"days","hours":"h","minutes":"m","seconds":"s","question":"Question","correct":"Correct!","wrong":"Incorrect","local":"Local game, no shared ranking","gift":"Open the gift"},
}
QUESTIONS={
 "ru":[["Месяцев в году?","12","10","13"],["Первый день года?","1 января","31 декабря","1 марта"],["Дней в декабре?","31","30","28"],["Замёрзшая вода?","Лёд","Пар","Туман"],["Что украшает ёлку?","Игрушки","Камни","Тетради"],["После декабря?","Январь","Май","Июнь"],["У снежинки сколько лучей?","6","5","8"],["Что падает зимой?","Снег","Листья","Песок"],["Какой год после 2026?","2027","2028","2025"],["Сколько часов в сутках?","24","12","36"]],
 "uz":[["Bir yilda neçta oy?","12","10","13"],["Yilning birinçi kuni?","1 yanvar","31 dekabr","1 mart"],["Dekabrda neçta kun?","31","30","28"],["Muzlagan suv?","Muz","Buğ","Tuman"],["Arçani nima bezaydi?","Oʻyinçoqlar","Toşlar","Daftarlar"],["Dekabrdan keyin?","Yanvar","May","Iyun"],["Qor parchasida neçta nur?","6","5","8"],["Qişda nima yoğadi?","Qor","Barg","Qum"],["2026 dan keyingi yil?","2027","2028","2025"],["Bir kunda neçta soat?","24","12","36"]],
 "en":[["Months in a year?","12","10","13"],["First day of the year?","January 1","December 31","March 1"],["Days in December?","31","30","28"],["Frozen water?","Ice","Steam","Fog"],["What decorates a tree?","Ornaments","Stones","Notebooks"],["After December?","January","May","June"],["Snowflake arms?","6","5","8"],["What falls in winter?","Snow","Leaves","Sand"],["Year after 2026?","2027","2028","2025"],["Hours in a day?","24","12","36"]]
}
SHELL="""<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
*{box-sizing:border-box}body{margin:0;font:15px system-ui,sans-serif;color:#fff4db;background:#153e32}.wrap{padding:14px;text-align:center}h2{font-size:18px;margin:3px 0 9px}p{margin:6px 0}small{color:#d1e5d2}button{font:inherit;color:#173c2e;background:#f4d88f;border:0;border-radius:12px;padding:9px 12px;margin:4px;min-height:40px}button:disabled{opacity:.55}.tree{position:relative;height:190px;max-width:240px;margin:0 auto}.pine{font-size:160px;line-height:190px}.orn{position:absolute;font-size:19px;transform:translate(-50%,-50%)}.star{position:absolute;top:4%;left:50%;transform:translate(-50%,-50%);font-size:30px}.big{font-size:38px;font-weight:700;font-variant-numeric:tabular-nums}.answers button{display:block;width:100%;margin:5px 0}.gift{font-size:76px;background:none;color:inherit}.row{display:flex;flex-wrap:wrap;justify-content:center}</style></head><body><main class="wrap"><h2 id="title"></h2><div id="root"></div><small id="note"></small></main><script>
const cfg=CONFIG, t=cfg.t, root=document.getElementById('root'), note=document.getElementById('note');
document.getElementById('title').textContent=t[cfg.kind];
let state={n:0,q:0,score:0,open:false};
try{const s=JSON.parse(localStorage.getItem('yy6:'+cfg.kind+':'+cfg.lang)||'null');if(s&&Number.isInteger(s.n)&&s.n>=0&&s.n<=10&&Number.isInteger(s.q)&&s.q>=0&&s.q<=10&&Number.isInteger(s.score)&&s.score>=0&&s.score<=s.q)state=s}catch(e){}
function save(){try{localStorage.setItem('yy6:'+cfg.kind+':'+cfg.lang,JSON.stringify(state))}catch(e){}}
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function btn(text,fn){const b=el('button',text);b.addEventListener('click',fn);return b}
function reset(){state={n:0,q:0,score:0,open:false};save();draw()}
function tree(n){const box=el('div',undefined,'tree');box.appendChild(el('div','🎄','pine'));const slots=[[50,25],[39,39],[61,39],[33,56],[50,54],[67,56],[29,72],[43,73],[57,73]];
for(let i=0;i<Math.min(9,n);i++){const a=el('span',['🔴','🟡','🔵','🎁','🟠'][i%5],'orn');a.style.left=slots[i][0]+'%';a.style.top=slots[i][1]+'%';box.appendChild(a)}if(n===10)box.appendChild(el('span','⭐','star'));return box}
function draw(){root.textContent='';if(cfg.kind==='tree'){root.appendChild(tree(state.n));root.appendChild(el('p',state.n+'/10'));if(state.n<10){const b=btn('🎁 +1',()=>{state.n++;save();draw()});root.appendChild(b)}else root.appendChild(el('p','🎉 '+t.card));root.appendChild(btn(t.reset,reset));note.textContent=t.local}
else if(cfg.kind==='quiz'){root.appendChild(tree(state.score));if(state.q===10){root.appendChild(el('p',t.finish+': '+state.score+'/10','big'));if(state.score===10)root.appendChild(el('p','🎉 ⭐ 🎉'));root.appendChild(btn(t.reset,reset))}else{const q=cfg.questions[state.q];root.appendChild(el('p',t.question+' '+(state.q+1)+'/10'));root.appendChild(el('p',q[0]));const a=el('div',undefined,'answers');let locked=false;for(let i=0;i<3;i++){const j=(i+state.q)%3;a.appendChild(btn(q[j+1],()=>{if(locked)return;locked=true;for(const x of a.children)x.disabled=true;state.q++;if(j===0)state.score++;save();root.appendChild(el('p',j===0?'✓ '+t.correct:t.wrong));root.appendChild(btn(t.next,draw))}))}root.appendChild(a)}note.textContent=t.local}
else if(cfg.kind==='card'){root.appendChild(btn(state.open?'🎉':'🎁',()=>{state.open=true;save();draw()}));root.appendChild(el('p',state.open?t.card:t.gift,'big'));if(state.open)root.appendChild(btn(t.reset,reset))}
else{const s=Math.max(0,Math.floor((Date.UTC(2026,11,31,19)-Date.now())/1000));root.appendChild(el('p',Math.floor(s/86400)+' '+t.days,'big'));root.appendChild(el('p',Math.floor(s/3600)%24+' '+t.hours+' : '+Math.floor(s/60)%60+' '+t.minutes+' : '+s%60+' '+t.seconds));if(!s)root.appendChild(el('p',t.card));note.textContent='2027 · UTC+5'}}
draw();if(cfg.kind==='timer')setInterval(draw,1000);
if(typeof TelegramWidget!=='undefined'&&typeof TelegramWidget.ready==='function')TelegramWidget.ready();
</script></body></html>"""

def widget_html(kind,lang):
    config=json.dumps({"kind":kind,"lang":lang,"t":COPY[lang],"questions":QUESTIONS[lang] if kind=="quiz" else []},ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")
    html=SHELL.replace("CONFIG",config)
    raw=html.encode("utf-8")
    if b"\x00" in raw or not 1<=len(raw)<=32768 or len(zlib.compress(raw,9))>4096:
        raise ValueError("Widget exceeds Telegram limits")
    return html

class WidgetRequest(BaseModel):
    kind:Literal["tree","quiz","timer","card","poll","live"]
    lang:Literal["uz","ru","en"]="uz"
    standard:bool=False

def live_media():
    # File IDs are bot-specific and must be obtained from real Telegram uploads.
    video=os.getenv("YANGIYIL_LIVE_VIDEO_FILE_ID","")
    photo=os.getenv("YANGIYIL_LIVE_PHOTO_FILE_ID","")
    if all(re.fullmatch(r"[A-Za-z0-9_-]{10,512}",v) for v in (video,photo)):
        return video,photo
    return None

ASSET_DIR=Path(__file__).parent/"share_assets"
def local_live_media():
    video=ASSET_DIR/"holiday-live.mp4"
    photo=ASSET_DIR/"holiday-live.jpg"
    try:
        if 0<video.stat().st_size<=10_000_000 and 0<photo.stat().st_size<=1_000_000:
            return video,photo
    except OSError:
        pass
    return None

def holiday_status_ids():
    return list(dict.fromkeys(x for x in os.getenv("YANGIYIL_HOLIDAY_EMOJI_IDS","").split(",")
        if re.fullmatch(r"[0-9]{1,20}",x)))[:6]

# Public Telegram sticker packs, not a user's stickers or account information.
HOLIDAY_PACKS=("HolidayKitByEmoji_Statuses","Emoji4Christmas","ChristmasThemeEmoji")
HOLIDAY_EMOJIS=("🎄","🎁","❄","☃","⭐","🌟","🎅","🔔","🎉","🦌","🕯","🧑")
_emoji_cache=(0,(),[])
_emoji_lock=Lock()

def available_emojis(token):
    global _emoji_cache
    ids=holiday_status_ids()
    key=tuple(ids)
    with _emoji_lock:
        now=time.monotonic()
        if _emoji_cache[0]>now and _emoji_cache[1]==key:
            return _emoji_cache[2]
        out=[]
        def collect(stickers,filter_holiday):
            for sticker in stickers:
                if not isinstance(sticker,dict) or sticker.get("type")!="custom_emoji":
                    continue
                emoji=sticker.get("emoji")
                cid=sticker.get("custom_emoji_id")
                if not isinstance(emoji,str) or not isinstance(cid,str) or not re.fullmatch(r"[0-9]{1,20}",cid):
                    continue
                if (filter_holiday and not any(x in emoji for x in HOLIDAY_EMOJIS)) or (ids and cid not in ids):
                    continue
                if cid not in {v["id"] for v in out} and emoji not in {v["emoji"] for v in out}:
                    out.append({"id":cid,"emoji":emoji[:16]})
                if len(out)>=6:
                    break
        if token:
            try:
                with httpx.Client(timeout=2,follow_redirects=False) as client:
                    if ids:
                        r=client.post("https://api.telegram.org/bot"+token+"/getCustomEmojiStickers",json={"custom_emoji_ids":ids})
                        body=r.json()
                        if r.status_code==200 and body.get("ok") is True:
                            collect(body.get("result",[]),False)
                    else:
                        for name in HOLIDAY_PACKS:
                            r=client.post("https://api.telegram.org/bot"+token+"/getStickerSet",json={"name":name})
                            body=r.json()
                            if r.status_code==200 and body.get("ok") is True and body.get("result",{}).get("sticker_type")=="custom_emoji":
                                collect(body["result"].get("stickers",[]),True)
                            if len(out)>=6 or r.status_code==429: break
            except (httpx.HTTPError,ValueError,AttributeError,TypeError):
                pass
        _emoji_cache=(now+(3600 if out else 120),key,out)
        return out

@router.get("/holiday-options",dependencies=[Depends(account_budget)])
def holiday_options(user=Depends(current_user)):
    token=os.getenv("TELEGRAM_BOT_TOKEN","")
    if os.getenv("VERCEL_ENV")!="production" or not token:
        return {"live":False,"emoji":[]}
    return {"live":bool(live_media() or local_live_media()),"emoji":available_emojis(token)}

@router.get("/diagnostics",dependencies=[Depends(account_budget)])
def telegram_diagnostics(user=Depends(current_user)):
    # Read-only, no delivery probe and no disclosure of token, user or raw API response.
    token=os.getenv("TELEGRAM_BOT_TOKEN","")
    bot=configured_bot_username()
    production=os.getenv("VERCEL_ENV")=="production"
    configured=bool(production and token and bot)
    result={"bot":"unavailable","widget_templates":False,"live_media":False,
            "private_widgets_only":True,"delivery_verified":False}
    if not configured:
        return result
    result["live_media"]=bool(live_media() or local_live_media())
    try:
        result["widget_templates"]=all(bool(widget_html(kind,lang))
            for kind in ("tree","quiz","timer","card") for lang in COPY)
    except ValueError:
        pass
    try:
        r=httpx.post("https://api.telegram.org/bot"+token+"/getMe",json={},timeout=3,follow_redirects=False)
        if r.status_code==429:
            result["bot"]="rate_limited"
        elif r.status_code==200:
            data=r.json()
            if data.get("ok") is True:
                identity=data.get("result",{})
                result["bot"]="connected" if identity.get("is_bot") is True and str(identity.get("username","")).lower()==bot.lower() else "mismatch"
    except (httpx.HTTPError,ValueError,AttributeError,TypeError):
        pass
    return result

def delivery_result(response):
    # Never expose or persist Telegram descriptions: they may contain identifiers.
    if response.status_code==429:
        return {"status":"failed","reason":"rate_limited"}
    if response.status_code>=500:
        return {"status":"uncertain","reason":"telegram_unavailable"}
    if response.status_code==403:
        return {"status":"failed","reason":"chat_unavailable"}
    if response.status_code==400:
        return {"status":"failed","reason":"rejected"}
    if response.status_code==200:
        if response.json().get("ok") is True:
            return {"status":"sent"}
        return {"status":"uncertain","reason":"telegram_unavailable"}
    return {"status":"failed","reason":"rejected"}

def message_payload(chat_id,bot,data):
    t=COPY[data.lang]
    markup={"inline_keyboard":[[{"text":t["open"],"url":"https://t.me/"+bot+"?startapp","style":"success"}]]}
    if data.kind=="live":
        media=live_media()
        if media is None:
            if not local_live_media():
                raise HTTPException(503,"Live photo not configured")
            media=("attach://video","attach://still")
        return "sendLivePhoto",{"chat_id":chat_id,"live_photo":media[0],"photo":media[1],"caption":t["card"]+" · YangiYil 2027","reply_markup":markup}
    if data.kind=="poll":
        q=QUESTIONS[data.lang][2]
        # Standard quiz first; avoid optional media and markup compatibility failures.
        return "sendPoll",{"chat_id":chat_id,"question":q[0],"options":[{"text":q[2]},{"text":q[1]},{"text":q[3]}],"type":"quiz","correct_option_ids":[1],"is_anonymous":True}
    return "sendWidget",{"chat_id":chat_id,"html":widget_html(data.kind,data.lang),"caption":t[data.kind]+" · YangiYil 2027","allow_queries":False,"protect_content":True}

def definitive_rejection(response):
    # Only a well-formed explicit 400 failure can trigger a different, standard message.
    if response.status_code not in (400,404):
        return False
    try:
        data=response.json()
        return data.get("ok") is False and data.get("error_code")==response.status_code
    except (ValueError,AttributeError):
        return False

def rejection_category(response):
    # Fixed categories, never the raw description (which may include private data).
    try:
        s=str(response.json().get("description","")).lower()
    except (ValueError,AttributeError):
        return "unknown"
    for label,terms in (
        ("permission",("not allowed","forbidden","not enough rights","bot was blocked","chat not found","user is deactivated")),
        ("widget_disabled",("widget_disabled","widgets are disabled","widget not supported","widget_not_allowed","widget_not_supported")),
        ("widget_size",("input_media_widget_too_large","widget too large")),
        ("widget_html",("html","zlib","compressed","widget_invalid","widget_data_invalid")),
        ("poll_media",("media","photo","file")),
        ("poll_options",("option","correct answer","quiz")),
        ("button",("button","keyboard","reply markup"))):
        if any(term in s for term in terms):return label
    return "unknown"

def standard_message(chat_id,bot,data):
    t=COPY[data.lang]
    line=t["card" if data.kind=="live" else data.kind]+" · YangiYil 2027"
    if data.kind=="timer":
        from datetime import datetime,timezone
        remaining=max(0,int((datetime(2026,12,31,19,tzinfo=timezone.utc)-datetime.now(timezone.utc)).total_seconds()))
        line+=f"\n{remaining//86400} {t['days']} · {remaining//3600%24} {t['hours']} · {remaining//60%60} {t['minutes']}"
    return {"chat_id":chat_id,"text":line,"reply_markup":{"inline_keyboard":[[{"text":t["open"],"url":"https://t.me/"+bot+"?startapp=page_games"}]]}}

@router.post("/widget",dependencies=[Depends(account_budget)])
def send_widget(data:WidgetRequest,user=Depends(current_user),conn=Depends(connection)):
    bot=configured_bot_username()
    token=os.getenv("TELEGRAM_BOT_TOKEN","")
    if os.getenv("VERCEL_ENV")!="production" or not bot or not token:
        raise HTTPException(503,"Telegram delivery unavailable")
    row=conn.execute("SELECT telegram_id FROM users WHERE id=%s",(user,)).fetchone()
    if not row: raise HTTPException(403,"Account unavailable")
    reserve_auth("telegram:widget:"+str(user),conn,3)
    chat_game_ready = data.kind in ("tree","quiz","card","timer") and len(os.getenv("YANGIYIL_CHAT_RELAY_SECRET",""))>=32 and os.getenv("YANGIYIL_CHAT_GAMES_ENABLED")=="true"
    direct_game = chat_game_ready and not data.standard and os.getenv("YANGIYIL_NATIVE_WIDGETS_ENABLED")!="true"
    if direct_game:
        from backend.chat_games import game_payload
        method,payload="sendMessage",{"chat_id":row["telegram_id"],**game_payload(data.kind,data.lang)}
        if data.kind=="tree":
            method="sendPhoto"
            payload["caption"]="🎄 "+COPY[data.lang]["tree"]+" · 0/10"
            payload.pop("text")
    else:
        method,payload=("sendMessage",standard_message(row["telegram_id"],bot,data)) if data.standard else message_payload(row["telegram_id"],bot,data)
    try:
        url="https://api.telegram.org/bot"+token+"/"+method
        if method=="sendPhoto" and direct_game:
            from backend.chat_game_art import tree_png
            fields={k:json.dumps(v,ensure_ascii=False) if isinstance(v,dict) else str(v) for k,v in payload.items()}
            r=httpx.post(url,data=fields,files={"photo":("tree.png",tree_png(0),"image/png")},timeout=8,follow_redirects=False)
            if definitive_rejection(r) and rejection_category(r)!="permission":
                from backend.chat_games import game_payload
                r=httpx.post("https://api.telegram.org/bot"+token+"/sendMessage",json={"chat_id":row["telegram_id"],**game_payload(data.kind,data.lang)},timeout=4,follow_redirects=False)
        elif method=="sendLivePhoto" and payload["live_photo"]=="attach://video":
            assets=local_live_media()
            if not assets:
                return {"status":"failed"}
            with assets[0].open("rb") as video,assets[1].open("rb") as photo:
                fields={k:json.dumps(v,ensure_ascii=False) if isinstance(v,dict) else str(v) for k,v in payload.items()}
                r=httpx.post(url,data=fields,files={"video":("holiday.mp4",video,"video/mp4"),"still":("holiday.jpg",photo,"image/jpeg")},timeout=10,follow_redirects=False)
        else:
            r=httpx.post(url,json=payload,timeout=8,follow_redirects=False)
        result=delivery_result(r)
        if method in ("sendWidget","sendPoll") and definitive_rejection(r):
            category="method_unavailable" if r.status_code==404 else rejection_category(r)
            logger.warning("Telegram native rejected: method=%s category=%s",method,category)
            if category != "permission":
                # Explicit self-send, one standard link instead of the rejected native format.
                chat_game = chat_game_ready
                if chat_game:
                    from backend.chat_games import game_payload
                    fallback_payload={"chat_id":row["telegram_id"],**game_payload(data.kind,data.lang)}
                else:
                    fallback_payload=standard_message(row["telegram_id"],bot,data)
                fallback=httpx.post("https://api.telegram.org/bot"+token+"/sendMessage",
                    json=fallback_payload,timeout=4,follow_redirects=False)
                fallback_result=delivery_result(fallback)
                if fallback_result["status"]=="sent":
                    return {"status":"sent","format":"chat_game" if chat_game else "link"}
                return fallback_result
        if result["status"]!="sent":
            logger.warning("Telegram self-send: method=%s status=%s reason=%s",method,r.status_code,result.get("reason","unknown"))
        if method=="sendWidget" and result["status"]=="sent":
            if not isinstance(r.json().get("result",{}).get("widget"),dict):
                logger.warning("Telegram widget response missing widget media")
                return {"status":"uncertain","reason":"telegram_unavailable"}
            return {"status":"sent","format":"widget"}
        if direct_game and result["status"]=="sent":
            return {"status":"sent","format":"chat_game"}
        if data.standard and result["status"]=="sent":
            return {"status":"sent","format":"link"}
        return result
    except (httpx.HTTPError,ValueError,AttributeError,OSError) as exc:
        logger.warning("Telegram self-send: method=%s error=%s",method,type(exc).__name__)
        return {"status":"uncertain","reason":"telegram_unavailable"}
