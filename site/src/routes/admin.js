const express = require('express');
const { query } = require('../db');
const { findUserById } = require('../services/users');

const router = express.Router();

function requireSession(req, res, next) {
  if (!req.session?.userId) return res.status(401).json({ error: 'Not authenticated' });
  next();
}

async function requireAdmin(req, res, next) {
  const user = await findUserById(req.session.userId);
  if (!user?.is_admin) return res.status(403).json({ error: 'Доступ только для администратора' });
  next();
}

router.get('/stats', requireSession, requireAdmin, async (req, res) => {
  try {
    const [users, tutors, lessons, messages] = await Promise.all([
      query('select count(*)::int as c from users'),
      query('select count(*)::int as c from tutor_profiles'),
      query('select count(*)::int as c from lessons'),
      query('select count(*)::int as c from messages')
    ]);
    const upcoming = await query(
      `select count(*)::int as c from lessons where status='booked' and start_ts >= now()`
    );
    res.json({
      users: users.rows[0].c,
      tutors: tutors.rows[0].c,
      lessons: lessons.rows[0].c,
      upcomingLessons: upcoming.rows[0].c,
      messages: messages.rows[0].c
    });
  } catch {
    res.status(500).json({ error: 'Ошибка' });
  }
});

router.get('/users', requireSession, requireAdmin, async (req, res) => {
  try {
    const resUsers = await query(
      `
      select id, email, role, name, city, is_admin, telegram_id, created_at
      from users
      order by id desc
      limit 200
    `
    );
    res.json({ users: resUsers.rows });
  } catch {
    res.status(500).json({ error: 'Ошибка' });
  }
});

router.get('/lessons', requireSession, requireAdmin, async (req, res) => {
  try {
    const resLessons = await query(
      `
      select l.id, l.start_ts, l.end_ts, l.status,
             tp.full_name as tutor_name,
             coalesce(u.name, u.email) as student_name
      from lessons l
      join tutor_profiles tp on tp.user_id = l.tutor_user_id
      left join users u on u.id = l.student_user_id
      order by l.start_ts desc
      limit 200
    `
    );
    res.json({ lessons: resLessons.rows });
  } catch {
    res.status(500).json({ error: 'Ошибка' });
  }
});

module.exports = { adminRouter: router };
