const express = require('express');
const { listTutors, getTutorById, searchSuggestions } = require('../services/tutors');
const { addReview } = require('../services/reviews');
const { findUserById } = require('../services/users');

const router = express.Router();

router.get('/suggest', async (req, res) => {
  try {
    const suggestions = await searchSuggestions(req.query.q, 12);
    res.json({ suggestions });
  } catch {
    res.status(500).json({ error: 'Ошибка подсказок' });
  }
});

router.get('/', async (req, res) => {
  const { subject, experience, format, city, priceMax, q } = req.query || {};
  try {
    const tutors = await listTutors({ subject, experience, format, city, priceMax, q });
    res.json(tutors);
  } catch (e) {
    res.status(500).json({ error: 'Ошибка получения списка репетиторов' });
  }
});

function requireSession(req, res, next) {
  if (!req.session?.userId) return res.status(401).json({ error: 'Войдите, чтобы оставить отзыв' });
  next();
}

router.post('/:id/reviews', requireSession, async (req, res) => {
  const tutorId = Number(req.params.id);
  if (Number.isNaN(tutorId)) return res.status(400).json({ error: 'Некорректный id' });

  if (req.session.userId === tutorId) {
    return res.status(400).json({ error: 'Нельзя оставить отзыв самому себе' });
  }

  const user = await findUserById(req.session.userId);
  if (user.role === 'tutor') {
    return res.status(403).json({ error: 'Репетиторы не могут оставлять отзывы' });
  }

  const { rating, text } = req.body || {};
  try {
    await addReview({
      tutorUserId: tutorId,
      authorUserId: user.id,
      authorName: user.name || user.email.split('@')[0],
      rating,
      text
    });
    const tutor = await getTutorById(tutorId, req.session.userId);
    res.json({ ok: true, tutor });
  } catch (e) {
    res.status(400).json({ error: e.message || 'Не удалось сохранить отзыв' });
  }
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (Number.isNaN(id)) return res.status(400).json({ error: 'Bad id' });
  try {
    const tutor = await getTutorById(id, req.session?.userId);
    if (!tutor) return res.status(404).json({ error: 'Репетитор не найден' });
    res.json(tutor);
  } catch {
    res.status(500).json({ error: 'Ошибка получения репетитора' });
  }
});

module.exports = { tutorsRouter: router };

