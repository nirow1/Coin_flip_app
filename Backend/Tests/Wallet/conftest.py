from unittest.mock import AsyncMock, MagicMock, patch
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from Backend.Wallet.router import router as wallet_router
from Backend.Auth.router import router as auth_router
from httpx import AsyncClient, ASGITransport
from Backend.Core.security import hash_password, create_access_token
from typing import AsyncGenerator
from Backend.db import Base, get_session
from Backend.Wallet.models import Wallet
from sqlalchemy import select
from Backend.Auth.models import User
from fastapi import FastAPI
from Backend.config import settings
from decimal import Decimal
from datetime import date
import pytest_asyncio

# --- Import all models so SQLAlchemy can resolve every relationship on User ---
import Backend.Notification.models  # noqa: F401  (Notification, relationship on User)
import Backend.Social.models  # noqa: F401  (Friend, relationship on User)
import Backend.Leader_board.model  # noqa: F401  (Leaderboard, relationship on User)
import Backend.Game.models  # noqa: F401  (any Game models referencing Base)
import pytest

# http://test clients cannot store Secure cookies from login.
settings.COOKIE_SECURE = False

TEST_DATABASE_URL = settings.TEST_DATABASE_URL


@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def engine():
    # Create engine once for the entire test session
    _engine = create_async_engine(TEST_DATABASE_URL)

    async with _engine.begin() as conn:  # type: ignore[arg-type]
        await conn.run_sync(Base.metadata.create_all)

    yield _engine

    async with _engine.begin() as conn:  # type: ignore[arg-type]
        await conn.run_sync(Base.metadata.drop_all)

    await _engine.dispose()


@pytest_asyncio.fixture(loop_scope="session")
async def session(engine) -> AsyncGenerator[AsyncSession, None]:
    # Each test gets its own transaction that is always rolled back after the test
    async with engine.connect() as conn:  # type: ignore[arg-type]
        await conn.begin()  # Start outer transaction

        test_session = async_sessionmaker(bind=conn,
                                          expire_on_commit=False,
                                          join_transaction_mode="create_savepoint")

        async with test_session() as s:
            try:
                yield s
            finally:
                await conn.rollback()  # Rollback the outer transaction, wiping all test data


@pytest_asyncio.fixture(loop_scope="session")
async def test_user(session):
    user = User(
        email="test@example.com",
        password_hash=hash_password("Secret123!"),
        country="CZ",
        dob=date(2000, 1, 1)
    )

    session.add(user)
    await session.flush()
    await session.commit()
    await session.refresh(user)

    return user

@pytest_asyncio.fixture(loop_scope="session")
async def test_wallet(session, test_user):
    wallet = Wallet(user_id=test_user.id, balance=Decimal("0.00"))

    session.add(wallet)
    await session.flush()
    await session.commit()
    await session.refresh(wallet)

    return wallet

@pytest_asyncio.fixture(loop_scope="session")
async def client(test_app, engine):
    async with engine.connect() as conn:
        await conn.begin()

        test_session_factory = async_sessionmaker(bind=conn,
                                                  expire_on_commit=False)

        async def override_get_session():
            async with test_session_factory() as s:
                yield s

        test_app.dependency_overrides[get_session] = override_get_session

        transport = ASGITransport(app=test_app)
        try:
            async with AsyncClient(transport=transport, base_url="http://test") as ac:
                yield ac
        finally:
            test_app.dependency_overrides.pop(get_session, None)
            await conn.rollback()

@pytest.fixture(scope="session")
def test_app():
    app = FastAPI()
    app.state.solana_payments_enabled = True
    app.include_router(auth_router, prefix="/auth")
    app.include_router(wallet_router)
    return app


@pytest_asyncio.fixture(loop_scope="session")
async def auth_user(client):
    # Session-scoped: patch locally (Tests/conftest SMTP mock is function-scoped).
    from Backend.Tests.Auth.email_test_helpers import raw_token_from_mock

    with patch(
        "Backend.Auth.service.send_verification_email",
        new_callable=AsyncMock,
    ) as mock_send:
        reg = await client.post(
            "/auth/register",
            json={
                "email": "router@example.com",
                "username": "routeruser",
                "password": "Secret123!",
                "country": "CZ",
                "dob": "2000-01-01",
            },
        )
        assert reg.status_code == 200, reg.text
        token_raw = raw_token_from_mock(mock_send)

    verify = await client.post("/auth/verify-email", json={"token": token_raw})
    assert verify.status_code == 200, verify.text

    # Login sets HttpOnly access_token cookie (body is {"ok": True} only)
    response = await client.post(
        "/auth/login",
        json={"email": "router@example.com", "password": "Secret123!"},
    )
    assert response.status_code == 200, response.text
    token = response.cookies.get("access_token")
    assert token, "login did not set access_token cookie"
    # Ensure subsequent requests authenticate via cookie (auth deps ignore Bearer).
    client.cookies.set("access_token", token)

    return {"token": token}

@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def committed_user_and_wallet(engine):
    async with engine.connect() as conn:
        await conn.begin()
        sf = async_sessionmaker(bind=conn, expire_on_commit=False)
        async with sf() as s:
            # Check if user already exists from a previous interrupted run
            result = await s.execute(select(User).where(User.email == "concurrent@example.com"))
            user = result.scalar_one_or_none()

            if user is None:
                user = User(
                    email="concurrent@example.com",
                    password_hash=hash_password("Secret123!"),
                    country="CZ",
                    dob=date(2000, 1, 1)
                )
                s.add(user)
                await s.flush()

                wallet = Wallet(user_id=user.id, balance=Decimal("0.00"))
                s.add(wallet)
            else:
                result = await s.execute(select(Wallet).where(Wallet.user_id == user.id))
                wallet = result.scalar_one()

            await s.commit()
            await s.refresh(user)
            await s.refresh(wallet)
        await conn.commit()

    return [user.id, wallet.id]


@pytest.fixture(autouse=True)
def mock_signature():
    """Prevent base58 decode errors — all tests use fake tx_hash strings."""
    with patch("Backend.Core.core_solana.Signature.from_string", return_value=MagicMock()):
        yield


@pytest.fixture()
def mock_keypair():
    """Mocks hot keypair load from settings secret store."""
    keypair = MagicMock()
    keypair.pubkey.return_value = MagicMock()
    with patch("Backend.Core.core_solana.Keypair.from_json", return_value=keypair):
        yield keypair


@pytest_asyncio.fixture(loop_scope="session")
async def solana_client(engine, test_app):
    """
    Provides an AsyncClient with:
      - a committed User and Wallet in the DB
      - get_session overridden to use a rolled-back test connection
      - a pre-built JWT token for the user
    Returns a dict: {"client": AsyncClient, "token": str, "user_id": int}
    """
    # --- Commit real data so it's visible across connections ---
    async with engine.connect() as setup_conn:
        await setup_conn.begin()
        sf = async_sessionmaker(bind=setup_conn, expire_on_commit=False)
        async with sf() as s:
            user = await s.scalar(
                select(User).where(User.email == "solana_deposit@example.com")
            )
            if user is None:
                user = User(
                    email="solana_deposit@example.com",
                    password_hash=hash_password("Secret123!"),
                    country="CZ",
                    dob=date(2000, 1, 1),
                )
                s.add(user)
                await s.flush()
                s.add(Wallet(user_id=user.id, balance=Decimal("0.00")))
                await s.flush()
            elif await s.scalar(select(Wallet).where(Wallet.user_id == user.id)) is None:
                s.add(Wallet(user_id=user.id, balance=Decimal("0.00")))
                await s.flush()

            await s.commit()
            await s.refresh(user)

        await setup_conn.commit()

    token = create_access_token({"sub": str(user.id)})

    # --- Per-test rolled-back connection for the client ---
    async with engine.connect() as conn:
        await conn.begin()
        test_sf = async_sessionmaker(bind=conn, expire_on_commit=False,
                                     join_transaction_mode="create_savepoint")

        async def override_get_session():
            async with test_sf() as s:
                yield s

        test_app.dependency_overrides[get_session] = override_get_session

        transport = ASGITransport(app=test_app)
        try:
            async with AsyncClient(transport=transport, base_url="http://test") as ac:
                # Auth deps read the access_token cookie (not Authorization header)
                ac.cookies.set("access_token", token)
                yield {"client": ac, "token": token, "user_id": user.id}
        finally:
            test_app.dependency_overrides.pop(get_session, None)
            await conn.rollback()

