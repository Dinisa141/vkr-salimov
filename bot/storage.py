"""Хранение JWT по chat_id (файл data/tokens.json)."""

from __future__ import annotations

import json
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent / "data"
TOKENS_FILE = DATA_DIR / "tokens.json"


def _load() -> dict[str, str]:
    if not TOKENS_FILE.exists():
        return {}
    try:
        return json.loads(TOKENS_FILE.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return {}


def _save(data: dict[str, str]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    TOKENS_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def get_token(chat_id: int) -> str | None:
    return _load().get(str(chat_id))


def set_token(chat_id: int, token: str) -> None:
    data = _load()
    data[str(chat_id)] = token
    _save(data)


def clear_token(chat_id: int) -> None:
    data = _load()
    data.pop(str(chat_id), None)
    _save(data)
