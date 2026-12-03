from typing import Literal
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from backend.auth import current_user
from backend.db import connection

router=APIRouter(prefix="/api/notifications")
class Preferences(BaseModel):
    enabled: bool=False
    santa: bool=True
    capsule: bool=True
    advent: bool=False
    lang: Literal["uz","ru","en"]="uz"

@router.get("/preferences")
def get_preferences(user=Depends(current_user),conn=Depends(connection)):
    row=conn.execute("SELECT enabled,santa,capsule,advent,lang FROM notification_preferences WHERE user_id=%s",(user,)).fetchone()
    return row or Preferences().model_dump()

@router.put("/preferences")
def update_preferences(data:Preferences,user=Depends(current_user),conn=Depends(connection)):
    conn.execute("""INSERT INTO notification_preferences(user_id,enabled,santa,capsule,advent,lang)
        VALUES (%s,%s,%s,%s,%s,%s)
        ON CONFLICT(user_id) DO UPDATE SET enabled=EXCLUDED.enabled,santa=EXCLUDED.santa,
        capsule=EXCLUDED.capsule,advent=EXCLUDED.advent,lang=EXCLUDED.lang,updated_at=now()""",
        (user,data.enabled,data.santa,data.capsule,data.advent,data.lang))
    conn.commit()
    return data.model_dump()

MESSAGES={
 "ru":{"santa":"🎁 Жеребьёвка завершена! Откройте YangiYil, чтобы узнать своего получателя.","gift":"🎁 Новый год близко. Не забудьте подготовить подарок!","capsule":"💌 Наступила дата открытия капсулы времени. Загляните в YangiYil.","advent":"❄️ Сегодня доступно новое задание в YangiYil."},
 "uz":{"santa":"🎁 Qurʼa yakunlandi! Sovgʻa oluvchini YangiYil ilovasida koʻring.","gift":"🎁 Yangi yil yaqin. Sovgʻa tayyorlashni unutmang!","capsule":"💌 Vaqt kapsulasini ochish kuni keldi. YangiYil ilovasini oching.","advent":"❄️ Bugun YangiYil ilovasida yangi topshiriq bor."},
 "en":{"santa":"🎁 The draw is complete! Open YangiYil to see your recipient.","gift":"🎁 New Year is close. Remember to prepare your gift!","capsule":"💌 Your time capsule is ready to open. Visit YangiYil.","advent":"❄️ A new daily challenge is available in YangiYil."}
}
def message(lang:str,kind:str)->str:
    return MESSAGES.get(lang,MESSAGES["uz"])[kind]

def allowed(p,kind:str)->bool:
    return bool(p and p["enabled"] and p["santa" if kind in ("santa","gift") else kind])
