import os
import re
from pathlib import Path

from dotenv import load_dotenv

_ENV_PATH = Path(__file__).resolve().parent / ".env"
_SITE_ENV = Path(__file__).resolve().parent.parent / "site" / ".env"
load_dotenv(_ENV_PATH)
if _SITE_ENV.exists():
    load_dotenv(_SITE_ENV, override=False)

BOT_TOKEN = (os.getenv("TELEGRAM_BOT_TOKEN") or "").strip().strip('"').strip("'")
API_BASE_URL = os.getenv("API_BASE_URL", "http://localhost:3001").rstrip("/")
# Для отвязки на сервере — тот же ключ, что BOT_API_KEY или JWT_SECRET в site/.env
BOT_API_KEY = (os.getenv("BOT_API_KEY") or os.getenv("JWT_SECRET") or "").strip()

_PLACEHOLDERS = {"", "your_bot_token_here", "получите_у_botfather"}


def _token_format_ok(token: str) -> bool:
    return bool(re.fullmatch(r"\d+:[A-Za-z0-9_-]{30,}", token))


if not BOT_TOKEN or BOT_TOKEN in _PLACEHOLDERS:
    raise SystemExit(
        f"Укажите TELEGRAM_BOT_TOKEN в файле:\n  {_ENV_PATH}\n\n"
        "Это токен чат-бота (одна строка вида 123456789:AAH...).\n"
        "Вставьте в .env:\n"
        "   TELEGRAM_BOT_TOKEN=123456789:AAH...\n"
    )

if not _token_format_ok(BOT_TOKEN):
    raise SystemExit(
        "TELEGRAM_BOT_TOKEN в .env неверного формата.\n"
        "Нужна одна строка без пробелов: <id>:<секрет>"
    )
