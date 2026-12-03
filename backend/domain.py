"""Pure domain rules. Never expose all draw assignments to participants."""
from datetime import datetime, date, timezone
from secrets import SystemRandom
from zoneinfo import ZoneInfo

TASHKENT = ZoneInfo("Asia/Tashkent")

def draw_santa(participants: list[str]) -> dict[str, str]:
    """Create one randomly ordered cycle with exactly one recipient per giver."""
    if not 2 <= len(participants) <= 50:
        raise ValueError("Expected 2 to 50 participants")
    ids = [item.strip() for item in participants]
    if any(not item or len(item) > 128 for item in ids):
        raise ValueError("Invalid participant ID")
    if len(set(ids)) != len(ids):
        raise ValueError("Duplicate participant ID")
    SystemRandom().shuffle(ids)
    return {giver: ids[(i + 1) % len(ids)] for i, giver in enumerate(ids)}

def tashkent_date(now: datetime | None = None) -> date:
    instant = datetime.now(timezone.utc) if now is None else now
    if instant.tzinfo is None or instant.utcoffset() is None:
        raise ValueError("Timezone-aware timestamp required")
    return instant.astimezone(TASHKENT).date()

def capsule_can_open(open_on: date, now: datetime | None = None) -> bool:
    return tashkent_date(now) >= open_on

def advent_can_open(day: int, now: datetime | None = None) -> bool:
    if not 1 <= day <= 31:
        raise ValueError("Invalid December day")
    return tashkent_date(now) >= date(2026, 12, day)

def new_year_seconds(now: datetime | None = None) -> int:
    instant = datetime.now(timezone.utc) if now is None else now
    if instant.tzinfo is None or instant.utcoffset() is None:
        raise ValueError("Timezone-aware timestamp required")
    target = datetime(2027, 1, 1, tzinfo=TASHKENT)
    return max(0, int((target.astimezone(timezone.utc) - instant.astimezone(timezone.utc)).total_seconds()))
