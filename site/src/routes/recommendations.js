const express = require('express');
const { query } = require('../db');
const { listPopularTutors } = require('../services/tutors');

const router = express.Router();

async function getPersonalizedForStudent(userId) {
  const prefRes = await query(
    'select preferred_subjects, preferred_format, preferred_city, goals from student_profiles where user_id=$1',
    [userId]
  );
  const pref = prefRes.rows[0] || {
    preferred_subjects: [],
    preferred_format: 'any',
    preferred_city: null,
    goals: null
  };

  const subjects = pref.preferred_subjects || [];
  const format = pref.preferred_format || 'any';
  const city = pref.preferred_city ? String(pref.preferred_city) : '';

  const resTutors = await query(
    `
    with scored as (
      select
        tp.user_id as id,
        tp.full_name as name,
        tp.experience_years as experience,
        tp.formats as format,
        tp.city,
        tp.price,
        tp.rating,
        coalesce(tp.about,'') as about,
        (select ts.subject from tutor_subjects ts where ts.tutor_user_id=tp.user_id limit 1) as subject,
        (
          case when cardinality($1::text[]) > 0
            then (
              select count(*)::int
              from tutor_subjects ts
              where ts.tutor_user_id=tp.user_id and ts.subject = any($1::text[])
            )
            else 0
          end
        ) as subject_score,
        (
          case
            when $2::text = 'any' then 0
            when $2::text = 'online' and tp.formats in ('online','both') then 2
            when $2::text = 'offline' and tp.formats in ('offline','both') then 2
            else -2
          end
        ) as format_score,
        (
          case
            when $3::text = '' then 0
            when coalesce(tp.city,'') ilike ('%' || $3::text || '%') then 2
            else -1
          end
        ) as city_score
      from tutor_profiles tp
    )
    select id, name, subject, experience, format, city, price, rating, about
    from scored
    order by (subject_score*3 + format_score + city_score) desc, rating desc nulls last, experience desc, price asc
    limit 3
  `,
    [subjects, format, city]
  );

  return resTutors.rows;
}

router.get('/', async (req, res) => {
  try {
    const userId = req.session?.userId;
    if (userId) {
      const userRes = await query('select role from users where id=$1', [userId]);
      const role = userRes.rows[0]?.role;
      if (role === 'student') {
        const personalized = await getPersonalizedForStudent(userId);
        if (personalized.length) return res.json(personalized);
      }
    }
    const popular = await listPopularTutors(3);
    res.json(popular);
  } catch (e) {
    console.error('recommendations error:', e.message);
    res.status(500).json({ error: 'Ошибка рекомендаций' });
  }
});

module.exports = { recommendationsRouter: router };
