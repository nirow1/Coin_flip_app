import pytest

from Backend.Tests.Auth.email_test_helpers import register_verify_login

REGISTER_BODY = {
    "email": "test@example.com",
    "password": "Secret123",
    "country": "CZ",
    "username": "tester",
    "dob": "2000-01-01",
}


@pytest.mark.asyncio
async def test_login_user(client, mock_send_verification_email):
    login = await register_verify_login(
        client, mock_send_verification_email, body=REGISTER_BODY
    )
    assert login.status_code == 200
    data = login.json()
    assert data == {"ok": True}
    assert "access_token" not in data
    assert "access_token" in login.cookies


@pytest.mark.asyncio
async def test_login_unverified_email_returns_403(client, mock_send_verification_email):
    reg = await client.post("/auth/register", json=REGISTER_BODY)
    assert reg.status_code == 200, reg.text
    mock_send_verification_email.assert_awaited()

    response = await client.post(
        "/auth/login",
        json={"email": REGISTER_BODY["email"], "password": REGISTER_BODY["password"]},
    )
    assert response.status_code == 403
    assert "verify" in response.json()["detail"].lower()
    assert "access_token" not in response.cookies


@pytest.mark.asyncio
async def test_login_wrong_password(client, mock_send_verification_email):
    await register_verify_login(
        client, mock_send_verification_email, body=REGISTER_BODY
    )

    response = await client.post(
        "/auth/login",
        json={"email": REGISTER_BODY["email"], "password": "WrongPass123"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


@pytest.mark.asyncio
async def test_login_wrong_email(client):
    response = await client.post(
        "/auth/login",
        json={"email": "nonexistent@example.com", "password": "Secret123"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"
