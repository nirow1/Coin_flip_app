import pytest
from sqlalchemy import select

from Backend.Auth.models import User

REGISTER_BODY = {
    "email": "test@example.com",
    "password": "Secret123",
    "country": "CZ",
    "username": "tester",
    "dob": "2000-01-01",
}


@pytest.mark.asyncio
async def test_register_user(client, mock_send_verification_email, db_session):
    response = await client.post("/auth/register", json=REGISTER_BODY)
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "test@example.com"

    mock_send_verification_email.assert_awaited()
    user = (
        await db_session.execute(select(User).where(User.email == REGISTER_BODY["email"]))
    ).scalar_one()
    assert user.is_email_verified is False
    assert user.email_verification_token_hash is not None


@pytest.mark.asyncio
async def test_register_user_incorrect_password(client):
    response = await client.post(
        "/auth/register",
        json={
            "email": "test@example.com",
            "password": "secret123",  # No uppercase letter — should fail validation
            "country": "CZ",
            "username": "tester",
            "dob": "2000-01-01",
        },
    )
    assert response.status_code == 422
