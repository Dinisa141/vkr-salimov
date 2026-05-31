const express = require('express');
const { query } = require('../db');
const { listLessonsForUser, bookLesson, cancelLesson } = require('../services/lessons');

const router = express.Router();

function requireSession(req, res, next) {
  if (!req.session?.userId) return res.status(401).json({ error: 'Not authenticated' });
  next();
}

router.get('/mine', requireSession, async (req, res) => {
  const userId = req.session.userId;
  const userRes = await query('select role from users where id=$1', [userId]);
  const role = userRes.rows[0]?.role;
  if (!role) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const scope = req.query.scope === 'archive' ? 'archive' : req.query.scope === 'upcoming' ? 'upcoming' : 'all';
    const lessons = await listLessonsForUser(userId, role, { scope });
    res.json({ lessons });
  } catch {
    res.status(500).json({ error: 'Ошибка загрузки' });
  }
});

router.post('/book', requireSession, async (req, res) => {
  const userId = req.session.userId;
  const { tutorId, startTs } = req.body || {};
  const tutorUserId = Number(tutorId);
  if (!tutorUserId || !startTs) return res.status(400).json({ error: 'Bad request' });

  try {
    const result = await bookLesson({
      userId,
      tutorUserId,
      startTs
    });
    res.json({ ok: true, ...result });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Ошибка записи' });
  }
});

router.post('/:id/cancel', requireSession, async (req, res) => {
  const userId = req.session.userId;
  const lessonId = Number(req.params.id);
  if (Number.isNaN(lessonId)) return res.status(400).json({ error: 'Bad lesson id' });

  const reason = (req.body?.reason || '').toString().slice(0, 500) || null;

  try {
    await cancelLesson(lessonId, userId);
    if (reason) {
      await query(`update lessons set cancel_reason=$2 where id=$1`, [lessonId, reason]);
    }
    res.json({ ok: true });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Ошибка отмены' });
  }
});

module.exports = { lessonsRouter: router };
