const express = require('express');
const { requireBearerAuth } = require('../auth/jwt');
const { findUserById } = require('../services/users');
const { query } = require('../db');
const { listTutors, getTutorById } = require('../services/tutors');
const { listLessonsForUser, bookLesson, cancelLesson } = require('../services/lessons');
const { getDueReminders, markReminderSent } = require('../services/reminders');

const router = express.Router();

function botKeyOk(req) {
  const expected = process.env.BOT_API_KEY || process.env.JWT_SECRET;
  if (!expected) return false;
  return req.headers['x-bot-key'] === expected;
}

router.post('/unlink-chat', async (req, res) => {
  if (!botKeyOk(req)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const chatId = Number(req.body?.chatId);
  if (!chatId) return res.status(400).json({ error: 'Укажите chatId' });
  try {
    const r = await query('update users set telegram_id=null where telegram_id=$1', [chatId]);
    res.json({ ok: true, cleared: r.rowCount });
  } catch {
    res.status(500).json({ error: 'Ошибка отвязки' });
  }
});

router.get('/reminders/due', async (req, res) => {
  if (!botKeyOk(req)) return res.status(403).json({ error: 'Forbidden' });
  try {
    const reminders = await getDueReminders();
    res.json({ reminders });
  } catch {
    res.status(500).json({ error: 'Ошибка' });
  }
});

router.post('/reminders/:lessonId/mark', async (req, res) => {
  if (!botKeyOk(req)) return res.status(403).json({ error: 'Forbidden' });
  const lessonId = Number(req.params.lessonId);
  try {
    await markReminderSent(lessonId);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Ошибка' });
  }
});

router.use(requireBearerAuth);

router.post('/unlink', async (req, res) => {
  try {
    await query('update users set telegram_id=null where id=$1', [req.tokenUser.id]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Не удалось отвязать аккаунт' });
  }
});

router.get('/me', async (req, res) => {
  try {
    const user = await findUserById(req.tokenUser.id);
    if (!user) return res.status(401).json({ error: 'Пользователь не найден' });
    res.json({ user });
  } catch {
    res.status(500).json({ error: 'Ошибка' });
  }
});

router.post('/link-telegram', async (req, res) => {
  const telegramId = Number(req.body?.telegramId);
  if (!telegramId) return res.status(400).json({ error: 'Укажите telegramId' });

  try {
    await query('update users set telegram_id=null where telegram_id=$1', [telegramId]);
    await query('update users set telegram_id=null where id=$1', [req.tokenUser.id]);
    await query('update users set telegram_id=$1 where id=$2', [telegramId, req.tokenUser.id]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Не удалось привязать чат-бот' });
  }
});

router.get('/tutors', async (req, res) => {
  try {
    const tutors = await listTutors({
      q: req.query.q,
      subject: req.query.subject,
      limit: 15
    });
    res.json({ tutors: tutors.slice(0, 15) });
  } catch {
    res.status(500).json({ error: 'Ошибка поиска' });
  }
});

router.get('/tutors/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (Number.isNaN(id)) return res.status(400).json({ error: 'Bad id' });
  try {
    const tutor = await getTutorById(id);
    if (!tutor) return res.status(404).json({ error: 'Не найден' });
    res.json({ tutor });
  } catch {
    res.status(500).json({ error: 'Ошибка' });
  }
});

router.get('/lessons', async (req, res) => {
  try {
    const user = await findUserById(req.tokenUser.id);
    const lessons = await listLessonsForUser(user.id, user.role, { scope: 'upcoming' });
    res.json({ lessons });
  } catch {
    res.status(500).json({ error: 'Ошибка' });
  }
});

router.post('/lessons/:id/cancel', async (req, res) => {
  const lessonId = Number(req.params.id);
  if (Number.isNaN(lessonId)) return res.status(400).json({ error: 'Bad id' });
  try {
    await cancelLesson(lessonId, req.tokenUser.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Ошибка отмены' });
  }
});

router.post('/lessons/book', async (req, res) => {
  const { tutorId, startTs } = req.body || {};
  const tutorUserId = Number(tutorId);
  if (!tutorUserId || !startTs) return res.status(400).json({ error: 'Укажите tutorId и startTs' });

  try {
    const result = await bookLesson({
      userId: req.tokenUser.id,
      tutorUserId,
      startTs
    });
    res.json({ ok: true, ...result });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Ошибка записи' });
  }
});

module.exports = { botApiRouter: router };
