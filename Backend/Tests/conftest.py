"""Shared test fixtures for Backend suites."""

from unittest.mock import AsyncMock, patch

import pytest


@pytest.fixture(autouse=True)
def mock_send_verification_email():
    """Never hit real SMTP; patch the name bound in AuthService."""
    with patch(
        "Backend.Auth.service.send_verification_email",
        new_callable=AsyncMock,
    ) as mock:
        yield mock
