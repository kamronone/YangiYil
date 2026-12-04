"""Only signed Telegram photo URLs; no server-side URL fetching."""
import os
import re

PHOTO=re.compile(r"https://t\.me/i/userpic/[0-9]{1,4}/[A-Za-z0-9_-]+\.(?:jpg|jpeg|svg|png|webp)",re.I)

def avatars_enabled():
    return os.getenv("FRIEND_AVATARS_ENABLED")=="true"

def safe_photo_url(value):
    return value if isinstance(value,str) and len(value)<=2048 and PHOTO.fullmatch(value) else None
