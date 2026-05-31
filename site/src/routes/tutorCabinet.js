const express = require('express');
const {
  listTutorSlots,
  setDaySlots,
  generateWeeklySlots
} = require('../services/availability');
const { slotToLocalParts } = require('../utils/slotTime');

const router = express.Router();

function requireSession(req, res, next) {
  if (!req.session?.userId) return res.status(401).json({ error: 'Not authenticated' });
  next();
}

async function requireTutor(req, res, next) {
  const { query } = require('../db');
  const userRes = await query('select role from users where id=$1', [req.session.userId]);
  if (userRes.rows[0]?.role !== 'tutor') {
    return res.status(403).json({ error: 'Только для репетиторов' });
  }
  next();
}

function defaultRange() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  const to = new Date(now.getFullYear(), now.getMonth() + 2, 0);
  return {
    from: slotToLocalParts(from).date,
    to: slotToLocalParts(to).date
  };
}

router.get('/availability', requireSession, requireTutor, async (req, res) => {
  const tutorId = req.session.userId;
  const def = defaultRange();
  const from = req.query.from || def.from;
  const to = req.query.to || def.to;
  try {
    const data = await listTutorSlots(tutorId, from, to);
    res.json(data);
  } catch {
    res.status(500).json({ error: 'Не удалось загрузить расписание' });
  }
});

router.put('/availability/day', requireSession, requireTutor, async (req, res) => {
  const tutorId = req.session.userId;
  const { date, hours } = req.body || {};
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'Укажите дату' });
  }
  try {
    const result = await setDaySlots(tutorId, date, hours);
    const monthStart = date.slice(0, 8) + '01';
    const [y, m] = date.split('-').map(Number);
    const monthEnd = slotToLocalParts(new Date(y, m, 0)).date;
    const data = await listTutorSlots(tutorId, monthStart, monthEnd);
    res.json({ ok: true, ...result, ...data });
  } catch (e) {
    res.status(400).json({ error: e.message || 'Ошибка сохранения' });
  }
});

router.post('/availability/generate', requireSession, requireTutor, async (req, res) => {
  const tutorId = req.session.userId;
  const { days = [], hours = [], weeks = 2 } = req.body || {};
  try {
    const { created } = await generateWeeklySlots(tutorId, { days, hours, weeks });
    res.json({ ok: true, created });
  } catch (e) {
    res.status(400).json({ error: e.message || 'Ошибка создания слотов' });
  }
});

module.exports = { tutorCabinetRouter: router };
