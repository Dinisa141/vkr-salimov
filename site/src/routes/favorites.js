const express = require('express');
const { query } = require('../db');
const { listFavorites, addFavorite, removeFavorite, listFavoriteIds } = require('../services/favorites');

const router = express.Router();

function requireSession(req, res, next) {
  if (!req.session?.userId) return res.status(401).json({ error: 'Not authenticated' });
  next();
}

router.get('/', requireSession, async (req, res) => {
  try {
    const tutors = await listFavorites(req.session.userId);
    res.json({ tutors });
  } catch {
    res.status(500).json({ error: 'Ошибка загрузки' });
  }
});

router.get('/ids', requireSession, async (req, res) => {
  try {
    const ids = await listFavoriteIds(req.session.userId);
    res.json({ ids: [...ids] });
  } catch {
    res.status(500).json({ error: 'Ошибка' });
  }
});

router.post('/:tutorId', requireSession, async (req, res) => {
  const tutorId = Number(req.params.tutorId);
  if (Number.isNaN(tutorId)) return res.status(400).json({ error: 'Bad id' });
  try {
    await addFavorite(req.session.userId, tutorId);
    res.json({ ok: true });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Ошибка' });
  }
});

router.delete('/:tutorId', requireSession, async (req, res) => {
  const tutorId = Number(req.params.tutorId);
  try {
    await removeFavorite(req.session.userId, tutorId);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Ошибка' });
  }
});

module.exports = { favoritesRouter: router };
