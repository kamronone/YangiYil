import os
import logging
from collections.abc import AsyncIterator, Iterator
from contextlib import contextmanager
from threading import Lock
import anyio
from anyio.lowlevel import RunVar
import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool, PoolTimeout
from fastapi import HTTPException

# Avoid leaking connection details through third-party pool diagnostics.
logging.getLogger("psycopg.pool").setLevel(logging.CRITICAL+1)
logging.getLogger("psycopg.pool").disabled=True
_lock=Lock()
_pools={}
_acquire_limiter=RunVar("yy_db_acquire")
_release_limiter=RunVar("yy_db_release")
POOL_MAX=12

def database_url() -> str | None:
    # Vercel Preview must never silently fall back to the shared main database.
    environment=os.environ.get("VERCEL_ENV")
    if environment == "preview":
        return os.environ.get("YANGIYIL_PREVIEW_DATABASE_URL")
    if environment == "production":
        return os.environ.get("DATABASE_URL")
    if environment is not None or os.environ.get("VERCEL")=="1":
        return None
    return os.environ.get("DATABASE_URL")

def get_pool(url: str) -> ConnectionPool:
    # Pools are process-local, isolated by DSN, and lazily opened.
    with _lock:
        pool=_pools.get(url)
        if pool is None:
            pool=ConnectionPool(conninfo=url,min_size=0,max_size=POOL_MAX,open=False,
                timeout=15,max_idle=60,max_lifetime=600,
                kwargs={"row_factory":dict_row,"connect_timeout":5,"prepare_threshold":None},
                check=ConnectionPool.check_connection)
            pool.open(wait=False)
            _pools[url]=pool
        return pool

@contextmanager
def sync_connection() -> Iterator[psycopg.Connection]:
    url=database_url()
    if not url:
        raise HTTPException(503,"Database not configured")
    pool=get_pool(url)
    try:
        conn=pool.getconn()
    except (PoolTimeout,psycopg.OperationalError):
        raise HTTPException(503,"Database unavailable",headers={"Retry-After":"2"}) from None
    try:
        try:
            yield conn
        except BaseException:
            conn.rollback()
            raise
        else:
            conn.commit()
    finally:
        pool.putconn(conn)

def limiter(var,capacity):
    value=var.get(None)
    if value is None:
        value=anyio.CapacityLimiter(capacity)
        var.set(value)
    return value

async def connection() -> AsyncIterator[psycopg.Connection]:
    # Pool waiters must not consume all synchronous handler threads.
    # Cleanup has a separate limiter, so a full acquisition queue cannot starve it.
    acquire=limiter(_acquire_limiter,16)
    release=limiter(_release_limiter,8)
    cm=sync_connection()
    with anyio.CancelScope(shield=True):
        conn=await anyio.to_thread.run_sync(cm.__enter__,limiter=acquire)
    try:
        yield conn
    except BaseException as exc:
        with anyio.CancelScope(shield=True):
            await anyio.to_thread.run_sync(cm.__exit__,type(exc),exc,exc.__traceback__,limiter=release)
        raise
    else:
        with anyio.CancelScope(shield=True):
            await anyio.to_thread.run_sync(cm.__exit__,None,None,None,limiter=release)
