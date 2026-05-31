require('dotenv').config();

const express = require('express');
const path = require('path');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);

const { getPool } = require('./src/db');
const { authRouter } = require('./src/routes/auth');
const { tutorsRouter } = require('./src/routes/tutors');
const { recommendationsRouter } = require('./src/routes/recommendations');
const { lessonsRouter } = require('./src/routes/lessons');
const { tutorCabinetRouter } = require('./src/routes/tutorCabinet');
const { botApiRouter } = require('./src/routes/botApi');
const { favoritesRouter } = require('./src/routes/favorites');
const { messagesRouter } = require('./src/routes/messages');
const { adminRouter } = require('./src/routes/admin');

const app = express();
const BASE_PORT = Number(process.env.PORT) || 3001;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Session for website
app.use(
  session({
    store: new pgSession({
      pool: getPool(),
      tableName: 'session'
    }),
    secret: process.env.SESSION_SECRET || 'dev_secret_change_me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 24 * 30
    }
  })
);

app.use('/api/auth', authRouter);
app.use('/api/tutors', tutorsRouter);
app.use('/api/recommendations', recommendationsRouter);
app.use('/api/lessons', lessonsRouter);
app.use('/api/tutor', tutorCabinetRouter);
app.use('/api/bot', botApiRouter);
app.use('/api/favorites', favoritesRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/admin', adminRouter);

app.get('/api/config/public', (req, res) => {
  const username = (process.env.TELEGRAM_BOT_USERNAME || '').replace('@', '');
  const link =
    process.env.TELEGRAM_BOT_LINK ||
    (username ? `https://t.me/${username}` : '');
  res.json({
    botUsername: username,
    botLink: link,
    botName: process.env.TELEGRAM_BOT_NAME || 'ПроРепетиторов'
  });
});

app.get('/api/health', (req, res) => res.json({ ok: true }));

function listen(port, attemptsLeft = 8) {
  const server = app.listen(port, () => {
    console.log(`ПроРепетиторов: http://localhost:${port}`);
    if (port !== BASE_PORT) {
      console.log(`(порт ${BASE_PORT} был занят, используется ${port})`);
    }
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
      listen(port + 1, attemptsLeft - 1);
      return;
    }
    if (err.code === 'EADDRINUSE') {
      console.error(
        `Порты ${BASE_PORT}–${port} заняты. Закройте лишние процессы node или задайте PORT в .env`
      );
      process.exit(1);
    }
    throw err;
  });
}

listen(BASE_PORT);
