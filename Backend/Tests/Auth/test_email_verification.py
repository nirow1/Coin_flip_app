"""Email confirmation: verify-email, resend, expiry, cooldown."""

from datetime import datetime

import pytest
from sqlalchemy import select

from Backend.Auth.models import User
from Backend.Tests.Auth.email_test_helpers import raw_token_from_mock

REGISTER_BODY = {
    "email": "verify@example.com",
    "password": "Secret123",
    "country": "CZ",
    "username": "verifier",
    "dob": "2000-01-01",
}


async def _register(client, mock_send):
    reg = await client.post("/auth/register", json=REGISTER_BODY)
    assert reg.status_code == 200, reg.text
    token = raw_token_from_mock(mock_send)
    return token


@pytest.mark.asyncio
async def test_verify_email_then_login(client, mock_send_verification_email):
    token = await _register(client, mock_send_verification_email)

    verify = await client.post("/auth/verify-email", json={"token": token})
    assert verify.status_code == 200
    assert verify.json() == {"ok": True}

    login = await client.post(
        "/auth/login",
        json={
            "email": REGISTER_BODY["email"],
            "password": REGISTER_BODY["password"],
        },
    )
    assert login.status_code == 200
    assert "access_token" in login.cookies


@pytest.mark.asyncio
async def test_verify_email_wrong_token_returns_400(client, mock_send_verification_email):
    await _register(client, mock_send_verification_email)

    response = await client.post(
        "/auth/verify-email", json={"token": "not-the-real-token"}
    )
    assert response.status_code == 400
    assert "invalid or expired" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_verify_email_expired_token_returns_400(
    client, mock_send_verification_email, db_session
):
    token = await _register(client, mock_send_verification_email)

    user = (
        await db_session.execute(
            select(User).where(User.email == REGISTER_BODY["email"])
        )
    ).scalar_one()
    # Naive past datetime — covers SQLite path + _as_utc
    user.email_verification_expires_at = datetime(2000, 1, 1)
    await db_session.commit()

    response = await client.post("/auth/verify-email", json={"token": token})
    assert response.status_code == 400
    assert "invalid or expired" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_resend_rotates_token(client, mock_send_verification_email, db_session):
    old_token = await _register(client, mock_send_verification_email)
    user = (
        await db_session.execute(
            select(User).where(User.email == REGISTER_BODY["email"])
        )
    ).scalar_one()
    old_hash = user.email_verification_token_hash

    # Move sent_at outside cooldown so resend is allowed
    user.email_verification_sent_at = datetime(2000, 1, 1)
    await db_session.commit()

    mock_send_verification_email.reset_mock()
    resend = await client.post(
        "/auth/resend-verification",
        json={"email": REGISTER_BODY["email"]},
    )
    assert resend.status_code == 200
    assert resend.json() == {"ok": True}

    new_token = raw_token_from_mock(mock_send_verification_email)
    assert new_token != old_token

    await db_session.refresh(user)
    assert user.email_verification_token_hash != old_hash

    old_verify = await client.post("/auth/verify-email", json={"token": old_token})
    assert old_verify.status_code == 400

    new_verify = await client.post("/auth/verify-email", json={"token": new_token})
    assert new_verify.status_code == 200


@pytest.mark.asyncio
async def test_resend_within_cooldown_skips_rotate(
    client, mock_send_verification_email, db_session
):
    await _register(client, mock_send_verification_email)
    user = (
        await db_session.execute(
            select(User).where(User.email == REGISTER_BODY["email"])
        )
    ).scalar_one()
    hash_before = user.email_verification_token_hash
    sent_before = user.email_verification_sent_at

    mock_send_verification_email.reset_mock()
    resend = await client.post(
        "/auth/resend-verification",
        json={"email": REGISTER_BODY["email"]},
    )
    assert resend.status_code == 200
    mock_send_verification_email.assert_not_awaited()

    await db_session.refresh(user)
    assert user.email_verification_token_hash == hash_before
    assert user.email_verification_sent_at == sent_before


@pytest.mark.asyncio
async def test_resend_unknown_email_still_200(client, mock_send_verification_email):
    mock_send_verification_email.reset_mock()
    response = await client.post(
        "/auth/resend-verification",
        json={"email": "nobody@example.com"},
    )
    assert response.status_code == 200
    assert response.json() == {"ok": True}
    mock_send_verification_email.assert_not_awaited()
