import hashlib
import logging
import secrets
from email.message import EmailMessage

import aiosmtplib

from Backend.config import settings

logger = logging.getLogger(__name__)


def generate_verification_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


async def send_verification_email(to: str, token: str) -> None:
    verify_url = f"{settings.FRONTEND_URL.rstrip('/')}/verify-email?token={token}"

    if not settings.SMTP_HOST.strip():
        logger.info("SMTP_HOST empty; verification URL for %s: %s", to, verify_url)
        return

    message = EmailMessage()
    message["From"] = settings.SMTP_FROM or settings.SMTP_USER
    message["To"] = to
    message["Subject"] = "Confirm your Daily Flip account"
    message.set_content(
        f"Confirm your email by opening this link:\n\n{verify_url}\n\n"
        f"This link expires in {settings.EMAIL_VERIFY_EXPIRE_HOURS} hours."
    )

    await aiosmtplib.send(
        message,
        hostname=settings.SMTP_HOST,
        port=settings.SMTP_PORT,
        username=settings.SMTP_USER or None,
        password=settings.SMTP_PASSWORD or None,
        start_tls=settings.SMTP_STARTTLS,
        timeout=settings.SMTP_TIMEOUT_SECONDS,
    )
