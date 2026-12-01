"""Convert Solana key material bytes to a base58 pubkey string."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from solders.keypair import Keypair
from solders.pubkey import Pubkey


def bytes_to_pubkey(raw: bytes | bytearray | list[int]) -> str:
    """
    Accept 32-byte pubkeys or 64-byte keypair secrets (secret || pubkey).
    Returns the base58 pubkey string.
    """
    data = bytes(raw)
    if len(data) == 32:
        return str(Pubkey.from_bytes(data))
    if len(data) == 64:
        return str(Keypair.from_bytes(data).pubkey())
    raise ValueError(f"expected 32 or 64 bytes, got {len(data)}")


def main() -> None:
    path = Path(sys.argv[1] if len(sys.argv) > 1 else "bytes.json")
    raw = [31,216,113,111,134,44,161,0,243,10,189,191,104,248,54,79,65,181,226,193,56,175,120,122,113,197,206,168,126,213,155,148,123,159,72,76,244,16,215,133,36,199,83,123,88,45,183,237,239,188,186,55,251,197,198,165,152,1,76,152,140,232,249,135]
    print(bytes_to_pubkey(raw))


if __name__ == "__main__":
    main()
