# Чат-бот ПроРепетиторов

Чат-бот на **aiogram 3** работает с API сайта (`/api/bot/...`).

## Установка

```powershell
cd "сайт и бот\bot"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

В `bot/.env` укажите:

- `TELEGRAM_BOT_TOKEN` — токен чат-бота (выдаётся при создании бота в мессенджере)
- `API_BASE_URL` — адрес сайта (например `http://localhost:3002`)

Сайт должен быть запущен (`npm start` в папке `site`).

## Запуск

```powershell
python main.py
```

## Привязка аккаунта

1. На сайте: личный кабинет → **Получить токен**
2. В чат-боте: `/link ваш_токен`

## Команды

- `/lessons` — предстоящие занятия
- `/search математика` — поиск репетиторов
- `/unlink` — отвязать аккаунт

Не публикуйте токены в открытых репозиториях и чатах.
