# ПроРепетиторов — веб-сервис

Планирование занятий с репетиторами: поиск, запись, личный кабинет, отзывы.

## Требования

- Node.js 18+
- PostgreSQL (БД `repet`)

## Быстрый старт

```powershell
cd site
copy .env.example .env
# Заполните DATABASE_URL, SESSION_SECRET, JWT_SECRET, BOT_API_KEY

npm install
npm run migrate
npm run seed
npm start
```

Сайт: http://localhost:3001

## Демо-аккаунты (пароль `demo12345`)

| Email | Роль |
|-------|------|
| `student@demo.local` | Ученик |
| `tutor1@demo.local` … `tutor50@demo.local` | Репетиторы |

Перед защитой выполните `npm run seed` — слоты генерируются на 21 день вперёд.

## Сценарий демо

1. Поиск репетитора на главной
2. Запись через календарь (ученик)
3. Личный кабинет → занятия, профиль, расписание (репетитор)
4. Отзыв на странице репетитора
5. Токен для чат-бота в кабинете

Чат-бот — см. `../bot/README.md`. В `bot/.env` укажите тот же порт, что выводит `npm start`.
