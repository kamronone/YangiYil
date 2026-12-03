import os
from collections.abc import Iterator
import psycopg
from psycopg.rows import dict_row
from fastapi import HTTPException

def connection() -> Iterator[psycopg.Connection]:
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise HTTPException(503, "Database not configured")
    try:
        conn = psycopg.connect(url, row_factory=dict_row, connect_timeout=5)
    except psycopg.OperationalError:
        raise HTTPException(503, "Database unavailable") from None
    with conn:
        yield conn
