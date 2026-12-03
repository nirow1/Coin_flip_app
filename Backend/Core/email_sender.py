import hashlib
import logging
import secrets
from email.message import EmailMessage

import aiosmtplib
import httpx

from Backend.config import settings

logger = logging.getLogger(__name__)

RESEND_API_URL = "https://api.resend.com/emails"


def generate_verification_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _verification_body(verify_url: str) -> str:
    return (
        f"Confirm your email by opening this link:\n\n{verify_url}\n\n"
        f"This link expires in {settings.EMAIL_VERIFY_EXPIRE_HOURS} hours."
    )


def _from_address() -> str:
    return (settings.SMTP_FROM or settings.SMTP_USER or "").strip()


def _resend_api_key() -> str:
    """Prefer RESEND_API_KEY; reuse SMTP_PASSWORD when host is Resend (Railway Hobby)."""
    key = settings.RESEND_API_KEY.strip()
    if key:
        return key
    if "resend.com" in settings.SMTP_HOST.lower() and settings.SMTP_PASSWORD.strip():
        return settings.SMTP_PASSWORD.strip()
    return ""


async def _send_via_resend(to: str, subject: str, text: str) -> None:
    from_addr = _from_address()
    if not from_addr:
        raise ValueError("SMTP_FROM (or SMTP_USER) required when sending via Resend")

    headers = {
        "Authorization": f"Bearer {_resend_api_key()}",
        "Content-Type": "application/json",
    }
    payload = {
        "from": from_addr,
        "to": [to],
        "subject": subject,
        "text": text,
    }
    timeout = settings.SMTP_TIMEOUT_SECONDS
    async with httpx.AsyncClient(timeout=timeout) as client:
        response = await client.post(RESEND_API_URL, headers=headers, json=payload)
        response.raise_for_status()


async def _send_via_smtp(to: str, subject: str, text: str) -> None:
    message = EmailMessage()
    message["From"] = _from_address() or settings.SMTP_USER
    message["To"] = to
    message["Subject"] = subject
    message.set_content(text)

    await aiosmtplib.send(
        message,
        hostname=settings.SMTP_HOST,
        port=settings.SMTP_PORT,
        username=settings.SMTP_USER or None,
        password=settings.SMTP_PASSWORD or None,
        start_tls=settings.SMTP_STARTTLS,
        timeout=settings.SMTP_TIMEOUT_SECONDS,
    )


async def send_verification_email(to: str, token: str) -> None:
    verify_url = f"{settings.FRONTEND_URL.rstrip('/')}/verify-email?token={token}"
    subject = "Confirm your Daily Flip account"
    text = _verification_body(verify_url)

    if _resend_api_key():
        await _send_via_resend(to, subject, text)
        return

    if settings.SMTP_HOST.strip():
        await _send_via_smtp(to, subject, text)
        return

    logger.info("No RESEND_API_KEY/SMTP_HOST; verification URL for %s: %s", to, verify_url)
