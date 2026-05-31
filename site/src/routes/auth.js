const express = require('express');
const {
  createUser,
  authenticate,
  findUserById,
  updateUserBasics,
  updatePassword
} = require('../services/users');
const { query } = require('../db');
const { signToken } = require('../auth/jwt');
const { saveUserAvatar } = require('../services/avatars');

const router = express.Router();

function requireSession(req, res, next) {
  if (!req.session?.userId) return res.status(401).json({ error: 'Not authenticated' });
  next();
}

router.get('/me', requireSession, async (req, res) => {
  const user = await findUserById(req.session.userId);
  res.json({ user });
});

router.get('/profile', requireSession, async (req, res) => {
  const userId = req.session.userId;
  const user = await findUserById(userId);
  const profile = { user };

  if (user.role === 'student') {
    const r = await query(
      'select goals, preferred_format, preferred_city, preferred_subjects from student_profiles where user_id=$1',
      [userId]
    );
    profile.student = r.rows[0] || null;
  }

  if (user.role === 'parent') {
    return res.status(403).json({ error: 'Роль родителя больше не поддерживается. Зарегистрируйтесь как ученик.' });
  }

  if (user.role === 'tutor') {
    const r = await query(
      `select full_name, experience_years, formats, about, about_full, price, rating, city
       from tutor_profiles where user_id=$1`,
      [userId]
    );
    const subs = await query('select subject from tutor_subjects where tutor_user_id=$1 order by subject', [
      userId
    ]);
    profile.tutor = r.rows[0] || null;
    if (profile.tutor) profile.tutor.subjects = subs.rows.map((s) => s.subject);
  }

  res.json({ profile });
});

router.patch('/profile', requireSession, async (req, res) => {
  const userId = req.session.userId;
  const user = await findUserById(userId);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });

  const body = req.body || {};

  try {
    if (body.currentPassword || body.newPassword) {
      if (!body.currentPassword || !body.newPassword) {
        return res.status(400).json({ error: 'Укажите текущий и новый пароль' });
      }
      await updatePassword(userId, {
        currentPassword: body.currentPassword,
        newPassword: body.newPassword
      });
    }

    if (body.email && body.email !== user.email) {
      const dup = await query('select 1 from users where email=$1 and id<>$2', [
        body.email,
        userId
      ]);
      if (dup.rowCount) {
        return res.status(409).json({ error: 'Такой email уже зарегистрирован' });
      }
    }

    await updateUserBasics(userId, {
      name: body.name !== undefined ? body.name : undefined,
      city: body.city !== undefined ? body.city : undefined,
      email: body.email !== undefined ? body.email : undefined
    });

    if (user.role === 'student') {
      const { goals, preferred_format, preferred_city, preferred_subjects } = body;
      const cur = await query(
        'select goals, preferred_format, preferred_city, preferred_subjects from student_profiles where user_id=$1',
        [userId]
      );
      const s = cur.rows[0] || {};
      await query(
        `
        insert into student_profiles (user_id, goals, preferred_format, preferred_city, preferred_subjects)
        values ($1,$2,$3,$4,$5)
        on conflict (user_id) do update
          set goals=$2,
              preferred_format=$3,
              preferred_city=$4,
              preferred_subjects=$5
      `,
        [
          userId,
          goals !== undefined ? goals : s.goals,
          preferred_format !== undefined ? preferred_format : s.preferred_format || 'any',
          preferred_city !== undefined ? preferred_city : s.preferred_city,
          Array.isArray(preferred_subjects) ? preferred_subjects : s.preferred_subjects || []
        ]
      );
    }

    if (user.role === 'tutor') {
      const { full_name, experience_years, formats, about, about_full, price, subjects } = body;
      const cur = await query(
        'select full_name, experience_years, formats, about, about_full, price, city from tutor_profiles where user_id=$1',
        [userId]
      );
      const t = cur.rows[0] || {};
      await query(
        `
        update tutor_profiles
        set full_name = $2,
            experience_years = $3,
            formats = $4,
            about = $5,
            about_full = $6,
            price = $7,
            city = $8
        where user_id = $1
      `,
        [
          userId,
          full_name !== undefined ? full_name : t.full_name,
          experience_years !== undefined ? Number(experience_years) : t.experience_years,
          formats !== undefined ? formats : t.formats,
          about !== undefined ? about : t.about,
          about_full !== undefined ? about_full : t.about_full,
          price !== undefined ? Number(price) : t.price,
          body.city !== undefined ? body.city : t.city
        ]
      );
      if (Array.isArray(subjects)) {
        await query('delete from tutor_subjects where tutor_user_id=$1', [userId]);
        for (const s of subjects) {
          if (!s) continue;
          await query('insert into tutor_subjects (tutor_user_id, subject) values ($1,$2)', [
            userId,
            s
          ]);
        }
      }
    }

    const updatedUser = await findUserById(userId);
    const profile = { user: updatedUser };

    if (updatedUser.role === 'student') {
      const r = await query(
        'select goals, preferred_format, preferred_city, preferred_subjects from student_profiles where user_id=$1',
        [userId]
      );
      profile.student = r.rows[0] || null;
    }

    if (updatedUser.role === 'parent') {
      return res.status(403).json({ error: 'Роль родителя больше не поддерживается' });
    }

    if (updatedUser.role === 'tutor') {
      const r = await query(
        `select full_name, experience_years, formats, about, about_full, price, rating, city
         from tutor_profiles where user_id=$1`,
        [userId]
      );
      const subs = await query('select subject from tutor_subjects where tutor_user_id=$1 order by subject', [
        userId
      ]);
      profile.tutor = r.rows[0] || null;
      if (profile.tutor) profile.tutor.subjects = subs.rows.map((s) => s.subject);
    }

    res.json({ ok: true, profile });
  } catch (e) {
    return res.status(e.status || 500).json({ error: e.message || 'Ошибка сохранения' });
  }
});

router.post('/profile/avatar', requireSession, async (req, res) => {
  const userId = req.session.userId;
  const { image } = req.body || {};
  try {
    const avatarUrl = await saveUserAvatar(userId, image);
    const user = await findUserById(userId);
    res.json({ ok: true, avatarUrl, user });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Не удалось загрузить фото' });
  }
});

router.post('/logout', (req, res) => {
  req.session?.destroy(() => {
    res.json({ ok: true });
  });
});

router.post('/register', async (req, res) => {
  const { email, password, role, name, city } = req.body || {};

  if (!email || !password || !role) {
    return res.status(400).json({ error: 'Заполните обязательные поля' });
  }
  if (!['student', 'tutor'].includes(role)) {
    return res.status(400).json({ error: 'Некорректная роль' });
  }

  try {
    const user = await createUser({ email, password, role, name, city });

    if (role === 'student') {
      const { goals, preferred_format, preferred_city, preferred_subjects } = req.body || {};
      await query(
        `
        insert into student_profiles (user_id, goals, preferred_format, preferred_city, preferred_subjects)
        values ($1,$2,$3,$4,$5)
        on conflict (user_id) do update
          set goals=excluded.goals,
              preferred_format=excluded.preferred_format,
              preferred_city=excluded.preferred_city,
              preferred_subjects=excluded.preferred_subjects
      `,
        [
          user.id,
          goals || null,
          preferred_format || 'any',
          preferred_city || null,
          Array.isArray(preferred_subjects) ? preferred_subjects : []
        ]
      );
    }

    if (role === 'tutor') {
      const { full_name, experience_years, formats, about, about_full, price, subjects } =
        req.body || {};
      await query(
        `
        insert into tutor_profiles (user_id, full_name, experience_years, formats, about, about_full, price, rating, city)
        values ($1,$2,$3,$4,$5,$6,$7,0,$8)
        on conflict (user_id) do update
          set full_name=excluded.full_name,
              experience_years=excluded.experience_years,
              formats=excluded.formats,
              about=excluded.about,
              about_full=excluded.about_full,
              price=excluded.price,
              city=excluded.city
      `,
        [
          user.id,
          full_name || name || email,
          Number(experience_years) || 0,
          formats || 'online',
          about || null,
          about_full || null,
          Number(price) || 1000,
          city || null
        ]
      );

      if (Array.isArray(subjects) && subjects.length) {
        await query('delete from tutor_subjects where tutor_user_id=$1', [user.id]);
        for (const s of subjects) {
          if (!s) continue;
          await query('insert into tutor_subjects (tutor_user_id, subject) values ($1,$2)', [
            user.id,
            s
          ]);
        }
      }
    }

    req.session.userId = user.id;
    const fullUser = await findUserById(user.id);
    res.json({ ok: true, user: fullUser });
  } catch (e) {
    if (String(e.message || '').includes('users_email_key')) {
      return res.status(409).json({ error: 'Такой email уже зарегистрирован' });
    }
    res.status(500).json({ error: 'Ошибка регистрации' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Введите email и пароль' });

  const user = await authenticate({ email, password });
  if (!user) return res.status(401).json({ error: 'Неверный email или пароль' });
  if (user.role === 'parent') {
    return res.status(403).json({ error: 'Роль родителя больше не поддерживается. Зарегистрируйтесь как ученик.' });
  }

  req.session.userId = user.id;
  const fullUser = await findUserById(user.id);
  res.json({ ok: true, user: fullUser });
});

// token for chat-bot / external API
router.post('/token', requireSession, async (req, res) => {
  const user = await findUserById(req.session.userId);
  const token = signToken({ id: user.id, role: user.role, email: user.email });
  res.json({ token });
});

module.exports = { authRouter: router, requireSession };

