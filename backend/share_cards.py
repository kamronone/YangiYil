"""Owner-initiated Telegram prepared photo invitations; signed public image URLs."""
import hashlib
import hmac
import io
import logging
import os
import re
import time
from pathlib import Path
from uuid import UUID, uuid4
from urllib.parse import urlencode
from typing import Literal
import httpx
from fastapi import APIRouter, Depends, HTTPException, Response, Query
from pydantic import BaseModel
from PIL import Image, ImageDraw, ImageFont
from backend.share_assets.generate_theme_trees import tree_art
from functools import lru_cache
from backend.auth import current_user, account_budget, configured_bot_username
from backend.db import connection
from backend.security import reserve_auth

router=APIRouter(prefix="/api/share")
logger=logging.getLogger(__name__)
TTL=3600
ORIGIN="https://yangiyil-preview.vercel.app"
COPY={
 "uz":("Yangi yil arçasi","Meni kim yaxşiroq biladi?","Testdan oʻting va arçani bezang!","🎄 Testni boşlaş","Doʻstlar"),
 "ru":("Новогодняя ёлка","Кто знает меня лучше всех?","Пройди тест и укрась ёлку!","🎄 Пройти тест","Друзья"),
 "en":("New Year tree","Who knows me best?","Take the quiz and decorate the tree!","🎄 Take the quiz","Friends"),
}
GIFT_COPY={
 "uz":("Sovğa arçasi","Menga nima sovğa qilasiz?","Sovğani tanlang va arçani bezang!","🎁 Sovğa tanlaş","Doʻstlar"),
 "ru":("Ёлка подарков","Что мне подаришь?","Выбери подарок и укрась ёлку!","🎁 Выбрать подарок","Друзья"),
 "en":("Gift tree","What would you give me?","Choose a gift and decorate the tree!","🎁 Choose a gift","Friends"),
}
WINTER_COPY={
 "uz":("Qorli arça","Yangi yilni qanday kutaman?","Bayram testidan oʻting!","❄️ Bayram testi","Doʻstlar"),
 "ru":("Зимняя ёлка","Как я встречаю Новый год?","Пройди праздничную викторину!","❄️ Праздничный тест","Друзья"),
 "en":("Winter tree","How do I celebrate New Year?","Take the festive quiz!","❄️ Holiday quiz","Friends"),
}
def invitation_copy(lang,theme):
    return {"gifts":GIFT_COPY,"newyear":WINTER_COPY}.get(theme,COPY)[lang]

PALETTES={
 "classic":((10,39,31),(33,77,53),"#c6a365","#214936","#f9e3ad","#b9d3b6"),
 "newyear":((13,32,61),(49,84,111),"#a8c9df","#254666","#edf7ff","#c6deee"),
 "gifts":((63,19,31),(111,43,43),"#e5b56e","#752e39","#ffe3aa","#f3c9b8"),
}

@lru_cache(maxsize=2)
def public_theme_art(theme):
    out=io.BytesIO()
    tree_art(theme).save(out,"WEBP",quality=90,method=6)
    return out.getvalue()

@router.get("/theme-art/{theme}")
def theme_art_image(theme:Literal["newyear","gifts"]):
    # Public deterministic artwork; no account data or database access.
    return Response(public_theme_art(theme),media_type="image/webp",headers={"Cache-Control":"public, max-age=3600"})

@lru_cache(maxsize=2)
def broadcast_art(theme):
    with Image.open(io.BytesIO(public_theme_art(theme))) as source:
        image=source.convert("RGBA")
        canvas=Image.new("RGB",image.size,(18,35,42) if theme=="newyear" else (63,19,31))
        canvas.paste(image,mask=image.getchannel("A"))
        canvas.thumbnail((1200,1200))
        out=io.BytesIO()
        canvas.save(out,"JPEG",quality=90,optimize=True)
        return out.getvalue()

@router.get("/broadcast-art/{theme}")
def broadcast_art_image(theme:Literal["newyear","gifts"]):
    return Response(broadcast_art(theme),media_type="image/jpeg",headers={"Cache-Control":"public, max-age=3600"})

def draw_ornament(d,px,py,i,theme):
    d.line((px,py-26,px,py-13),fill="#e5c98a",width=3)
    if theme=="gifts":
        color=("#c65a59","#d8a64c","#b46b8c")[i%3]
        d.rounded_rectangle((px-17,py-11,px+17,py+22),radius=3,fill=color,outline="#ffe0a2",width=2)
        d.rectangle((px-3,py-11,px+3,py+22),fill="#ffe0a2")
        d.rectangle((px-17,py+1,px+17,py+6),fill="#ffe0a2")
        d.ellipse((px-12,py-24,px,py-10),outline="#ffe0a2",width=3)
        d.ellipse((px,py-24,px+12,py-10),outline="#ffe0a2",width=3)
    elif theme=="newyear":
        if i%2==0:
            import math
            for j in range(6):
                a=j*math.pi/3
                ex=px+math.cos(a)*17;ey=py+math.sin(a)*17
                d.line((px,py,ex,ey),fill="#f4fbff",width=3)
                for side in (-1,1):
                    b=a+side*.7
                    d.line((px+math.cos(a)*10,py+math.sin(a)*10,ex-math.cos(b)*6,ey-math.sin(b)*6),fill="#d7edf9",width=2)
        else:
            d.polygon([(px-7,py-12),(px+7,py-12),(px+14,py+11),(px-14,py+11)],fill="#d8e7f0",outline="#ffffff")
            d.ellipse((px-14,py+8,px+14,py+15),fill="#a6c8df")
            d.ellipse((px-4,py+13,px+4,py+20),fill="#e4bf72")
    else:
        colors=("#e6bb63","#d47380","#8cb899")
        d.ellipse((px-17,py-17,px+17,py+17),fill=colors[i%3],outline="#ffe9b3",width=2)
        d.ellipse((px-8,py-10,px-2,py-4),fill="#fff7df")

class Prepare(BaseModel):
    lang:Literal["uz","ru","en"]="uz"

def sign(token,tid,lang,expires):
    return hmac.new(token.encode(),f"yangiyil-share-card-v1:{tid}:{lang}:{expires}".encode(),hashlib.sha256).hexdigest()

def valid_signature(token,tid,lang,expires,sig,now=None):
    now=int(time.time()) if now is None else now
    return bool(token and lang in COPY and now<expires<=now+TTL and re.fullmatch(r"[a-f0-9]{64}",sig) and hmac.compare_digest(sign(token,tid,lang,expires),sig))

def clean_name(value):
    # Single-line plain text, no markup, no direction controls.
    import unicodedata
    return "".join(c for c in str(value) if not unicodedata.category(c).startswith("C")).strip()[:40] or "YangiYil"

def photo_result(bot,tid,name,lang,url,theme='classic'):
    heading,question,challenge,button,_=invitation_copy(lang,theme)
    return {"type":"photo","id":uuid4().hex,"photo_url":url,"thumbnail_url":url,
      "photo_width":900,"photo_height":1125,"title":heading,
      "caption":f"🎄 {clean_name(name)} · {heading}\n{question}\n{challenge}",
      "reply_markup":{"inline_keyboard":[[{"text":button,"url":f"https://t.me/{bot}?startapp=friends_{tid}","style":"success"}]]}}

def card_font(size):
    for name in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf","DejaVuSans-Bold.ttf"):
        try: return ImageFont.truetype(name,size),True
        except OSError: pass
    return ImageFont.load_default(size=size),False

def render_card(name,lang,count,theme='classic'):
    w,h=900,1125
    count=max(0,min(100,int(count)))
    img=Image.new("RGB",(w,h))
    d=ImageDraw.Draw(img)
    start,end,frame,panel,accent,muted=PALETTES.get(theme,PALETTES["classic"])
    for y in range(h):
        t=y/h
        d.line((0,y,w,y),fill=tuple(round(a+(b-a)*t) for a,b in zip(start,end)))
    d.rounded_rectangle((26,26,874,1099),radius=42,outline=frame,width=2)
    d.rounded_rectangle((38,38,862,1087),radius=32,outline=panel,width=1)
    for i in range(84):
        x=52+(i*137)%796; y=48+(i*193)%1029; r=1+i%3
        d.ellipse((x-r,y-r,x+r,y+r),fill=tuple((v*2+180)//3 for v in start))
    for x,y in ((90,116),(809,126),(110,382),(792,452),(102,756),(806,800)):
        d.polygon([(x,y-12),(x+3,y-3),(x+12,y),(x+3,y+3),
                   (x,y+12),(x-3,y+3),(x-12,y),(x-3,y-3)],fill="#eed39a")
    def text(value,y,size,color,max_width=760):
        f,_=card_font(size)
        while d.textlength(value,font=f)>max_width and size>16:
            size-=2; f,_=card_font(size)
        d.text((450,y),value,font=f,fill=color,anchor="mm")
    d.rounded_rectangle((276,57,624,116),radius=29,fill=panel,outline=frame,width=2)
    text("YangiYil 2027",86,32,"#fff1cf")
    _,unicode_ok=card_font(40)
    heading,question,challenge,button,people=invitation_copy(lang,theme)
    detail=({"uz":"1 ta sovğa","ru":"Один подарок","en":"One gift"} if theme=="gifts" else {"uz":"10 ta savol","ru":"10 вопросов","en":"10 questions"})[lang]
    if unicode_ok:
        text(clean_name(name),165,46,"#fffaf0")
        text(question,232,42,accent)
        text(detail,281,28,muted)
    else:
        text(clean_name(name) if clean_name(name).isascii() else "YangiYil",165,46,"#fffaf0")
        text("2027",232,42,accent)
        text("1" if theme=="gifts" else "10",281,28,muted)
    art_path=Path(__file__).parent/"share_assets"/"tree.webp"
    with Image.open(art_path if theme not in ("newyear","gifts") else io.BytesIO(public_theme_art(theme))) as source:
        art=source.convert("RGBA")
    scale=min(690/art.width,650/art.height)
    art=art.resize((max(1,round(art.width*scale)),max(1,round(art.height*scale))),Image.Resampling.LANCZOS)
    x=(w-art.width)//2;y=300+(650-art.height)//2
    img.paste(art,(x,y),art)
    # Only real participants add ornaments; no fake activity or inflated counts.
    slots=((.50,.24),(.41,.36),(.59,.36),(.34,.49),(.50,.49),(.66,.49),(.27,.64),(.42,.64),(.58,.64),(.73,.64))
    for i,(sx,sy) in enumerate(slots[:min(10,count)]):
        draw_ornament(d,int(x+sx*art.width),int(y+sy*art.height),i,theme)
    d.rounded_rectangle((72,963,828,1065),radius=24,fill=panel,outline=frame,width=2)
    if unicode_ok:
        text(challenge,995,32,"#fff1cf",700)
        text(people+" · "+str(count),1035,26,muted)
    else:
        text("YangiYil 2027",995,32,"#fff1cf")
        text(str(count),1035,26,muted)
    out=io.BytesIO();img.save(out,"JPEG",quality=88,optimize=True)
    return out.getvalue()

@router.post("/friends/{tid}/prepare",dependencies=[Depends(account_budget)])
def prepare(tid:UUID,data:Prepare,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("share:"+str(user),conn,6)
    row=conn.execute("""SELECT t.nickname,u.telegram_id,t.theme FROM friend_trees t
        JOIN users u ON u.id=t.owner_user_id WHERE t.id=%s AND t.owner_user_id=%s""",(tid,user)).fetchone()
    if not row: raise HTTPException(404,"Tree not found")
    token=os.getenv("TELEGRAM_BOT_TOKEN","")
    bot=configured_bot_username()
    if not token or not bot: raise HTTPException(503,"Sharing unavailable")
    # Protected previews cannot serve photos to Telegram; production is the public origin.
    if os.getenv("VERCEL_ENV")!="production": raise HTTPException(503,"Sharing unavailable in preview")
    expires=int(time.time())+TTL
    url=ORIGIN+"/api/share/friends/"+str(tid)+"/photo?"+urlencode({"lang":data.lang,"expires":expires,"sig":sign(token,tid,data.lang,expires)})
    payload={"user_id":int(row["telegram_id"]),"result":photo_result(bot,tid,row["nickname"],data.lang,url,row.get("theme","classic")),
        "allow_user_chats":True,"allow_group_chats":True,"allow_bot_chats":False,"allow_channel_chats":False}
    try:
        r=httpx.post("https://api.telegram.org/bot"+token+"/savePreparedInlineMessage",json=payload,timeout=8,follow_redirects=False)
        body=r.json()
        if r.status_code!=200 or body.get("ok") is not True:
            logger.warning("Prepared Telegram invitation rejected: status=%s",r.status_code)
            raise ValueError()
        result=body["result"]
        if not isinstance(result["id"],str) or not result["id"] or len(result["id"])>256: raise ValueError()
    except (httpx.HTTPError,ValueError,KeyError,TypeError,AttributeError) as exc:
        logger.warning("Prepared Telegram invitation failed: %s",type(exc).__name__)
        raise HTTPException(503,"Telegram sharing unavailable") from None
    return {"id":result["id"]}

@router.get("/friends/{tid}/photo")
def photo(tid:UUID,lang:Literal["uz","ru","en"],expires:int,sig:str):
    token=os.getenv("TELEGRAM_BOT_TOKEN","")
    if os.getenv("VERCEL_ENV")!="production" or not valid_signature(token,tid,lang,expires,sig):
        raise HTTPException(404,"Card not found")
    gen=connection()
    conn=next(gen)
    try:
        reserve_auth("share:photo",conn,240)
        row=conn.execute("""SELECT t.nickname,t.theme,(SELECT count(*) FROM friend_results r
            WHERE r.tree_id=t.id AND r.participant_user_id IS NOT NULL) AS count
            FROM friend_trees t WHERE t.id=%s AND t.owner_user_id IS NOT NULL""",(tid,)).fetchone()
        if not row: raise HTTPException(404,"Card not found")
        return Response(render_card(row["nickname"],lang,min(100,int(row["count"])),row.get("theme","classic")),media_type="image/jpeg")
    finally:
        gen.close()

@router.post("/friends/{tid}/story",dependencies=[Depends(account_budget)])
def story(tid:UUID,data:Prepare,user=Depends(current_user),conn=Depends(connection)):
    reserve_auth("share:story:"+str(user),conn,6)
    row=conn.execute("SELECT id FROM friend_trees WHERE id=%s AND owner_user_id=%s",(tid,user)).fetchone()
    if not row: raise HTTPException(404,"Tree not found")
    token=os.getenv("TELEGRAM_BOT_TOKEN","")
    if not token or os.getenv("VERCEL_ENV")!="production":
        raise HTTPException(503,"Sharing unavailable")
    expires=int(time.time())+TTL
    return {"url":ORIGIN+"/api/share/friends/"+str(tid)+"/photo?"+urlencode({"lang":data.lang,"expires":expires,"sig":sign(token,tid,data.lang,expires)})}


# Finite public artwork variants, without account data, uploads or database reads.
STORY_COPY={
    "uz":("Yangi 2027-yil muborak!","Doʻstlik testi","Mening natijam","Siz ham sinab koʻring!"),
    "ru":("С Новым 2027 годом!","Тест дружбы","Мой результат","Попробуйте и вы!"),
    "en":("Happy New Year 2027!","Friendship quiz","My score","Try it yourself!"),
}
@lru_cache(maxsize=36)
def render_public_story(lang,theme,score=None):
    w,h=1080,1920
    start,end,frame,panel,accent,muted=PALETTES[theme]
    img=Image.new("RGB",(w,h))
    d=ImageDraw.Draw(img)
    for y in range(h):
        t=y/(h-1)
        d.line((0,y,w,y),fill=tuple(round(a+(b-a)*t) for a,b in zip(start,end)))
    d.rounded_rectangle((40,140,1040,1780),radius=52,outline=frame,width=3)
    for i in range(110):
        x=60+i*137%960;y=160+i*193%1600;r=1+i%4
        d.ellipse((x-r,y-r,x+r,y+r),fill=muted)
    def text(value,y,size,color):
        f,_=card_font(size)
        while d.textlength(value,font=f)>900 and size>18:
            size-=2;f,_=card_font(size)
        d.text((540,y),value,font=f,fill=color,anchor="mm")
    greeting,quiz,result,cta=STORY_COPY[lang]
    text("YangiYil 2027",260,48,accent)
    text(greeting if score is None else quiz,430,66,"#fffaf0")
    if score is None:
        text("2027",600,120,accent)
    else:
        text(result,550,40,muted)
        text(f"{score}/10",670,126,accent)
    path=Path(__file__).parent/"share_assets"/"tree.webp"
    with Image.open(path if theme=="classic" else io.BytesIO(public_theme_art(theme))) as source:
        art=source.convert("RGBA")
    scale=min(830/art.width,820/art.height)
    art=art.resize((max(1,round(art.width*scale)),max(1,round(art.height*scale))),Image.Resampling.LANCZOS)
    x=(w-art.width)//2;y=760+(820-art.height)//2
    img.paste(art,(x,y),art)
    if score is not None:
        slots=((.50,.24),(.41,.36),(.59,.36),(.34,.49),(.50,.49),(.66,.49),(.27,.64),(.42,.64),(.58,.64),(.73,.64))
        for i,(sx,sy) in enumerate(slots[:score]):
            draw_ornament(d,int(x+sx*art.width),int(y+sy*art.height),i,theme)
    text(cta,1640,43,"#fffaf0")
    text("@YangiYil202Bot",1710,34,accent)
    out=io.BytesIO()
    img.save(out,"JPEG",quality=86,optimize=True)
    return out.getvalue()

@router.get("/story-art/{lang}/{theme}")
def story_art(lang:Literal["uz","ru","en"],theme:Literal["classic","newyear","gifts"],score:int|None=Query(default=None,ge=0,le=10)):
    return Response(render_public_story(lang,theme,score),media_type="image/jpeg",headers={"Cache-Control":"public, max-age=86400"})
