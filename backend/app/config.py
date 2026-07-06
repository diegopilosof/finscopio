"""Loads backend/.env into os.environ (existing variables win)."""

import os
from pathlib import Path

ENV_FILE = Path(__file__).resolve().parent.parent / ".env"


def load_env() -> None:
    if not ENV_FILE.exists():
        return
    for line in ENV_FILE.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        if key.startswith("export "):
            key = key[len("export "):].strip()
        value = value.strip()
        # Strip an inline comment only when the value is not quoted.
        if value and value[0] in "\"'":
            quote = value[0]
            end = value.find(quote, 1)
            value = value[1:end] if end != -1 else value[1:]
        elif " #" in value:
            value = value.split(" #", 1)[0].strip()
        # A real .env value wins over an empty/unset environment variable, but
        # a non-empty pre-existing var (deliberate override) is left alone.
        if os.environ.get(key):
            continue
        os.environ[key] = value


load_env()
