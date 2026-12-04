import os
from collections.abc import Iterator
import psycopg
from psycopg.rows import dict_row
from fastapi import HTTPException

def database_url() -> str | None:
    # Vercel Preview must never silently fall back to the shared main database.
    environment=os.environ.get("VERCEL_ENV")
    if environment == "preview":
        return os.environ.get("YANGIYIL_PREVIEW_DATABASE_URL")
    if environment == "production":
        return os.environ.get("DATABASE_URL")
    # Unknown hosted environment must never select main implicitly.
    if environment is not None or os.environ.get("VERCEL")=="1":
        return None
    return os.environ.get("DATABASE_URL")

def connection() -> Iterator[psycopg.Connection]:
    url = database_url()
    if not url:
        raise HTTPException(503, "Database not configured")
    try:
        conn = psycopg.connect(url, row_factory=dict_row, connect_timeout=5)
    except psycopg.OperationalError:
        raise HTTPException(503, "Database unavailable") from None
    with conn:
        yield conn
