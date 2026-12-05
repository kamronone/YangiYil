"""Private quiz completion messages, independent of optional reminders."""
import os
import logging
from datetime import datetime
from zoneinfo import ZoneInfo
import httpx
from backend.notification_worker import deliver
from backend.auth import configured_bot_username

logger = logging.getLogger(__name__)
QUESTIONS = [
    [
        "Eng yaxşi oqşom?",
        "Uyda",
        "Doʻstlar bilan",
        "Kinoda",
        "Sayrda"
    ],
    [
        "Sevimli faslim?",
        "Qiş",
        "Bahor",
        "Yoz",
        "Kuz"
    ],
    [
        "Qaysi içimlikni tanlayman?",
        "Çoy",
        "Qahva",
        "Şarbat",
        "Suv"
    ],
    [
        "Qaysi sovğa yoqadi?",
        "Kitob",
        "Taassurot",
        "Şirinlik",
        "Syurpriz"
    ],
    [
        "Sayohatda eng muhimi?",
        "Tabiat",
        "Taom",
        "Tarix",
        "Hamrohlar"
    ],
    [
        "Xabarlarga qaçon javob beraman?",
        "Darhol",
        "Bir soatda",
        "Keçqurun",
        "Eslasam"
    ],
    [
        "«5 daqiqada çiqaman» desam?",
        "Rostdan 5 daqiqa",
        "15 daqiqa",
        "Yarim soat",
        "Hali tayyorlanyapman"
    ],
    [
        "Yangi yilda nimani yoqtiraman?",
        "Sovğalar",
        "Çiroqlar",
        "Oilaviy keçki ovqat",
        "Qor"
    ],
    [
        "Kayfiyatimni nima koʻtaradi?",
        "Musiqa",
        "Hazil",
        "Mazali taom",
        "Suhbat"
    ],
    [
        "2027 yilgi orzum?",
        "Sayohat",
        "Oʻqiş yoki işda muvaffaqiyat",
        "Salomatlik",
        "Yaqinlar bilan koʻproq vaqt"
    ]
]

def format_result(name, username, expected, guesses, attempt, tree_id):
    score = sum(a == b for a, b in zip(expected, guesses))
    name = " ".join(str(name or "Doʻst").split())[:80]
    handle = " @" + username if username else ""
    lines = ["⭐ Barça javoblar toʻğri!" if score == 10 else "🎄 Doʻstingiz testni yakunladi!",
             f"👤 {name}{handle}", f"🏆 Natija: {score}/10 ({score*10}%)",
             f"✅ Toʻğri: {score}   ❌ Notoʻğri: {10-score}",
             f"🔄 Uriniş: {attempt}", datetime.now(ZoneInfo("Asia/Tashkent")).strftime("%d.%m.%Y %H:%M"), ""]
    for i, (a,b) in enumerate(zip(expected, guesses)):
        q = QUESTIONS[i]
        lines.append(f"{i+1}. {q[0]}\n{'✅' if a==b else '❌'} {q[b+1]}")
        if a != b:
            lines.append(f"Toʻğri javob: {q[a+1]}")
    bot = configured_bot_username()
    if bot:
        lines.extend(["", f"🎄 https://t.me/{bot}?startapp=friends_{tree_id}"])
    return "\n".join(lines)

def notify_completed(conn, owner, participant, tree_id, expected, guesses, attempt):
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    if os.getenv("VERCEL_ENV") != "production" or not token or owner == participant:
        return
    # Called only after the transaction commits a newly completed attempt.
    # Do not retry ambiguous Telegram sends; never roll back a saved score.
    try:
        row = conn.execute("""SELECT o.telegram_id, p.display_name, p.telegram_username
            FROM users o CROSS JOIN users p WHERE o.id=%s AND p.id=%s""",
            (owner, participant)).fetchone()
        if not row or not row["telegram_id"]:
            return
        body = format_result(row["display_name"], row["telegram_username"], expected, guesses, attempt, tree_id)
        with httpx.Client(timeout=4, follow_redirects=False) as client:
            status = deliver(client, token, row["telegram_id"], body)
        if status != "sent":
            logger.warning("Friend quiz notification: %s", status)
    except Exception as exc:
        conn.rollback()
        logger.warning("Friend quiz notification failed: %s", type(exc).__name__)
