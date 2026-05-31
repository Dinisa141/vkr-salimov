# ПроРепетиторов

Веб-сайт для записи к репетиторам + Telegram-бот.  
Дипломный проект (ВКР).

## Что внутри

- `site/` — сайт (Node.js + Express + PostgreSQL)
- `bot/` — Telegram-бот (Python + aiogram)

## Что нужно заранее

1. **Node.js** 18+
2. **PostgreSQL** — база с именем `repet`
3. **Python** 3.10+ (для бота)
4. Токен Telegram-бота (если нужен бот)

## Запуск сайта

```powershell
cd site
copy .env.example .env
```

В `.env` пропиши пароль от PostgreSQL в `DATABASE_URL` и любые секреты вместо `change_me`.

```powershell
npm install
npm run migrate
npm run seed
npm start
```

Открой в браузере адрес из консоли (обычно http://localhost:3001).

**Демо-вход после seed:**
- ученик: `student@demo.local` / `demo12345`
- репетитор: `tutor1@demo.local` / `demo12345`

## Запуск бота

Сначала должен работать сайт.

```powershell
cd bot
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

В `bot/.env`:
- `TELEGRAM_BOT_TOKEN` — токен от @BotFather
- `API_BASE_URL` — адрес сайта (тот же порт, что в консоли при `npm start`)
- `BOT_API_KEY` — как `JWT_SECRET` на сайте

```powershell
python main.py
```

Привязка: в кабинете на сайте «Получить токен» → в боте `/link токен`.

## Команды бота

- `/lessons` — мои занятия
- `/search математика` — поиск репетитора
- `/link` / `/unlink` — привязка аккаунта
