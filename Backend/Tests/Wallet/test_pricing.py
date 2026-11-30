"""Pricing: Jupiter SOL/USD parse rejects and ceil lamports math."""

from __future__ import annotations

import time
from decimal import ROUND_CEILING, Decimal
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException

from Backend.Wallet import pricing
from Backend.Wallet.pricing import (
    SOL_MINT,
    SPREAD,
    SWAP_BUFFER,
    _parse_jupiter_sol_usd,
    quote_buy_lamports,
)


def _jupiter_payload(*, usd_price: float | int | str = 150.0) -> dict:
    return {
        SOL_MINT: {
            "usdPrice": usd_price,
            "blockId": 1,
            "decimals": 9,
        }
    }


def test_parse_jupiter_sol_usd_accepts_positive_price():
    parsed = _parse_jupiter_sol_usd(_jupiter_payload(usd_price=150.25))
    assert parsed["price"] == Decimal("150.25")
    assert parsed["published_time"] <= int(time.time())


def test_parse_jupiter_sol_usd_rejects_missing_usd_price():
    with pytest.raises(ValueError, match="missing usdPrice"):
        _parse_jupiter_sol_usd({})


def test_parse_jupiter_sol_usd_rejects_non_positive_price():
    with pytest.raises(ValueError, match="Non positive"):
        _parse_jupiter_sol_usd(_jupiter_payload(usd_price=0))


@pytest.mark.asyncio
async def test_quote_buy_lamports_rounds_up():
    """ceil(credits * (1+fee) / price * 1e9) — fractional lamports must round up."""
    redis = AsyncMock()
    redis.get = AsyncMock(return_value=None)
    redis.set = AsyncMock()

    # Use price 99.99 so credits*multiplier/price*1e9 is not an integer.
    price = Decimal("99.99")
    fee = SPREAD + SWAP_BUFFER
    raw = Decimal(1) * (Decimal(1) + fee) / price * Decimal("1e9")
    assert raw != raw.to_integral_value()

    with patch(
        "Backend.Wallet.pricing.get_sol_usd_price",
        new_callable=AsyncMock,
        return_value={"price": price, "published_time": int(time.time())},
    ):
        result = await quote_buy_lamports(1, redis)

    expected = int(raw.to_integral_value(rounding=ROUND_CEILING))
    assert result["lamports"] == expected
    assert result["lamports"] == int(raw) + 1  # must have rounded up
    assert result["price"] == str(price)
    assert result["fee"] == str(fee)
    assert result["price_source"] == pricing.PRICE_SOURCE


@pytest.mark.asyncio
async def test_get_sol_usd_price_fail_closed_on_fetch_error():
    redis = AsyncMock()
    redis.get = AsyncMock(return_value=None)

    with patch(
        "Backend.Wallet.pricing._fetch_sol_usd_from_jupiter",
        new_callable=AsyncMock,
        side_effect=RuntimeError("jupiter down"),
    ):
        with pytest.raises(HTTPException) as exc:
            await pricing.get_sol_usd_price(redis)

    assert exc.value.status_code == 503
    assert "oracle" in str(exc.value.detail).lower()
