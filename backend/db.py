import os
from collections.abc import Iterator
import psycopg
from psycopg.rows import dict_row
from fastapi import HTTPException

def database_url() -> str | None:
    # Vercel Preview must never silently fall back to the shared main database.
    if os.environ.get("VERCEL_ENV") == "preview":
        return os.environ.get("YANGIYIL_PREVIEW_DATABASE_URL")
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
