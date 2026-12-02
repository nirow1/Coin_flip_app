import os

# Must be set before Backend.config / Backend.main import (settings loads at import time).
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("JWT_SECRET", "test-jwt-secret-key-at-least-32-bytes!")
os.environ.setdefault("JWT_REFRESH_SECRET", "test-jwt-refresh-secret-32-bytes!!")
os.environ.setdefault("COOKIE_SECURE", "false")
os.environ.setdefault("SOLANA_WEBHOOK_SECRET", "test-solana-webhook-secret")
os.environ.setdefault("SOLANA_RPC_URL", "https://api.devnet.solana.com")
os.environ.setdefault("SOLANA_CLUSTER", "devnet")
os.environ.setdefault(
    "SOLANA_COLD_RECEIVE_ADDRESS", "Cold1111111111111111111111111111111111111"
)
os.environ.setdefault(
    "SOLANA_HOT_WALLET_ADDRESS", "Hot11111111111111111111111111111111111111"
)
os.environ.setdefault(
    "SOLANA_USDC_MINT", "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"
)

import fakeredis.aioredis as fakeredis
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from Backend.config import settings
from Backend.Core.core_redis import get_redis
from Backend.db import Base, get_session
from Backend.main import app

# Ensure http://test clients can store Secure cookies from login/refresh.
settings.COOKIE_SECURE = False

# Shared in-memory DB so client + db_session see the same tables/rows.
TEST_DATABASE_URL = "sqlite+aiosqlite://"


@pytest_asyncio.fixture
async def client():
    engine = create_async_engine(
        TEST_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestSession = async_sessionmaker(engine, expire_on_commit=False)

    async with engine.begin() as conn:  # type: ignore[arg-type]
        await conn.run_sync(Base.metadata.create_all)

    async def override_get_session():
        async with TestSession() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    fake_redis = fakeredis.FakeRedis(decode_responses=True)

    async def override_get_redis():
        return fake_redis

    app.dependency_overrides[get_session] = override_get_session
    app.dependency_overrides[get_redis] = override_get_redis

    # Expose factory for tests that need direct DB access (expiry backdates, etc.)
    app.state.test_session_factory = TestSession

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as ac:
        yield ac

    async with engine.begin() as conn:  # type: ignore[arg-type]
        await conn.run_sync(Base.metadata.drop_all)

    app.dependency_overrides.clear()
    await engine.dispose()
    await fake_redis.aclose()


@pytest_asyncio.fixture
async def db_session(client):
    """Direct session on the same in-memory DB as `client`."""
    TestSession = app.state.test_session_factory
    async with TestSession() as session:
        yield session
        await session.commit()
