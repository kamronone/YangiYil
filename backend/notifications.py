import os
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.auth import current_user, recent_user, account_budget
from backend.db import connection
from backend.security import reserve_auth

router=APIRouter(prefix="/api/notifications",dependencies=[Depends(account_budget)])
class Preferences(BaseModel):
    enabled: bool=False
    santa: bool=True
    capsule: bool=True
    advent: bool=False
    friends: bool=False
    lang: Literal["uz","ru","en"]="uz"

@router.get("/preferences")
def get_preferences(user=Depends(current_user),conn=Depends(connection)):
    row=conn.execute("SELECT enabled,santa,capsule,advent,friends,lang FROM notification_preferences WHERE user_id=%s",(user,)).fetchone()
    return row or Preferences().model_dump()

@router.put("/preferences")
def update_preferences(data:Preferences,user=Depends(current_user),conn=Depends(connection)):
    conn.execute("""INSERT INTO notification_preferences(user_id,enabled,santa,capsule,advent,friends,lang)
        VALUES (%s,%s,%s,%s,%s,%s,%s)
        ON CONFLICT(user_id) DO UPDATE SET enabled=EXCLUDED.enabled,santa=EXCLUDED.santa,
        capsule=EXCLUDED.capsule,advent=EXCLUDED.advent,friends=EXCLUDED.friends,lang=EXCLUDED.lang,updated_at=now()""",
        (user,data.enabled,data.santa,data.capsule,data.advent,data.friends,data.lang))
    conn.commit()
    return data.model_dump()

MESSAGES={
 "ru":{"friends":"🎄 Новый друг украсил вашу ёлку! Откройте YangiYil, чтобы посмотреть результат.","santa":"🎁 Жеребьёвка завершена! Откройте YangiYil, чтобы узнать своего получателя.","gift":"🎁 Новый год близко. Не забудьте подготовить подарок!","capsule":"💌 Наступила дата открытия капсулы времени. Загляните в YangiYil.","advent":"❄️ Сегодня доступно новое задание в YangiYil."},
 "uz":{"friends":"🎄 Yangi doʻst arçangizni bezadi! Natijani YangiYil ilovasida koʻring.","santa":"🎁 Qurʼa yakunlandi! Sovğa oluvçini YangiYil ilovasida koʻring.","gift":"🎁 Yangi yil yaqin. Sovğa tayyorlaşni unutmang!","capsule":"💌 Vaqt kapsulasini oçiş kuni keldi. YangiYil ilovasini oçing.","advent":"❄️ Bugun YangiYil ilovasida yangi topşiriq bor."},
 "en":{"friends":"🎄 A new friend decorated your tree! Open YangiYil to see the result.","santa":"🎁 The draw is complete! Open YangiYil to see your recipient.","gift":"🎁 New Year is close. Remember to prepare your gift!","capsule":"💌 Your time capsule is ready to open. Visit YangiYil.","advent":"❄️ A new daily challenge is available in YangiYil."}
}
def message(lang:str,kind:str)->str:
    return MESSAGES.get(lang,MESSAGES["uz"])[kind]

def allowed(p,kind:str)->bool:
    return bool(p and p["enabled"] and p.get("santa" if kind in ("santa","gift") else kind,False))

def delivery_mode():
    if os.getenv("NOTIFICATIONS_ENABLED")!="true" or not os.getenv("TELEGRAM_BOT_TOKEN"):
        return "disabled"
    if os.getenv("VERCEL_ENV")=="preview":
        return "test"
    return "worker" if os.getenv("VERCEL_ENV")=="production" and len(os.getenv("CRON_SECRET",""))>=32 else "disabled"

@router.get("/status")
def delivery_status(user=Depends(current_user)):
    return {"mode":delivery_mode()}

TEST_MESSAGES={
    "ru":"🎄 YangiYil: тестовое уведомление. Доставка работает!",
    "uz":"🎄 YangiYil: sinov bildirişnomasi. Yetkaziş işlayapti!",
    "en":"🎄 YangiYil: test notification. Delivery works!"
}

@router.post("/test")
def test_notification(user=Depends(recent_user),conn=Depends(connection)):
    # Only the signed-in recipient can request this fixed message, never a supplied chat ID.
    if delivery_mode() not in ("test","worker"):
        raise HTTPException(404,"Test delivery unavailable")
    p=conn.execute("""SELECT p.enabled,p.lang,u.telegram_id
        FROM notification_preferences p JOIN users u ON u.id=p.user_id
        WHERE p.user_id=%s""",(user,)).fetchone()
    if not p or not p["enabled"] or not p["telegram_id"]:
        raise HTTPException(403,"Enable notifications first")
    # Reserve before making the external call. A failed/ambiguous send is not retried.
    reserve_auth("notifications:test:global",conn,5)
    reserve_auth("notifications:test:"+str(user),conn,1)
    from backend.notification_worker import deliver
    import httpx
    with httpx.Client(timeout=8,follow_redirects=False) as client:
        status=deliver(client,os.environ["TELEGRAM_BOT_TOKEN"],p["telegram_id"],TEST_MESSAGES.get(p["lang"],TEST_MESSAGES["uz"]))
    return {"status":status}
