"""Helpers for email-verification auth tests (not a pytest conftest)."""

from unittest.mock import AsyncMock


def raw_token_from_mock(mock_send: AsyncMock) -> str:
    """Token passed to send_verification_email(to, token)."""
    assert mock_send.await_count >= 1 or mock_send.call_count >= 1
    args = mock_send.call_args.args
    assert len(args) >= 2, "expected send_verification_email(to, token)"
    return args[1]


async def register_verify_login(
    client,
    mock_send: AsyncMock,
    *,
    body: dict,
    login_email: str | None = None,
    login_password: str | None = None,
):
    """Register → capture token from SMTP mock → verify → login."""
    reg = await client.post("/auth/register", json=body)
    assert reg.status_code == 200, reg.text

    token = raw_token_from_mock(mock_send)
    verify = await client.post("/auth/verify-email", json={"token": token})
    assert verify.status_code == 200, verify.text

    login = await client.post(
        "/auth/login",
        json={
            "email": login_email or body["email"],
            "password": login_password or body["password"],
        },
    )
    assert login.status_code == 200, login.text
    return login
