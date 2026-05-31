const { query } = require('../db');
const { buildAvailabilityMap } = require('./availability');

function normalizeFormat(f) {
  if (f === 'online') return 'online';
  if (f === 'offline') return 'offline';
  if (f === 'both') return 'both';
  return null;
}

async function listTutors({ q, subject, experience, format, city, priceMax }) {
  const where = [];
  const params = [];

  const push = (sql, val) => {
    params.push(val);
    where.push(sql.replace('$', `$${params.length}`));
  };

  if (q) {
    const pattern = `%${q}%`;
    params.push(pattern);
    const p = `$${params.length}`;
    where.push(
      `(tp.full_name ilike ${p} or exists (select 1 from tutor_subjects ts where ts.tutor_user_id=tp.user_id and ts.subject ilike ${p}) or coalesce(tp.about,'') ilike ${p})`
    );
  }

  if (subject) {
    push(
      `exists (select 1 from tutor_subjects ts where ts.tutor_user_id=tp.user_id and ts.subject = $)`,
      subject
    );
  }

  if (experience) {
    const minExp = Number(experience);
    if (!Number.isNaN(minExp)) push(`tp.experience_years >= $`, minExp);
  }

  const fmt = normalizeFormat(format);
  if (fmt === 'online') {
    where.push(`tp.formats in ('online','both')`);
  } else if (fmt === 'offline') {
    where.push(`tp.formats in ('offline','both')`);
    if (city) push(`coalesce(tp.city,'') ilike $`, `%${city}%`);
  }

  if (priceMax) {
    const max = Number(priceMax);
    if (!Number.isNaN(max)) push(`tp.price <= $`, max);
  }

  const res = await query(
    `
    select
      tp.user_id as id,
      tp.full_name as name,
      tp.experience_years as experience,
      tp.formats as format,
      tp.city,
      tp.price,
      tp.rating,
      coalesce(tp.about,'') as about,
      u.avatar_url,
      (select ts.subject from tutor_subjects ts where ts.tutor_user_id=tp.user_id limit 1) as subject
    from tutor_profiles tp
    join users u on u.id = tp.user_id
    ${where.length ? `where ${where.join(' and ')}` : ''}
    order by tp.rating desc nulls last, tp.experience_years desc, tp.price asc
    limit 200
  `,
    params
  );

  return res.rows.map((r) => ({
    ...r,
    format: r.format,
    about: r.about || ''
  }));
}

async function getTutorById(id, viewerUserId = null) {
  const tutorRes = await query(
    `
    select
      tp.user_id as id,
      tp.full_name as name,
      tp.experience_years as experience,
      tp.formats as format,
      tp.city,
      tp.price,
      tp.rating,
      coalesce(tp.about,'') as about,
      coalesce(tp.about_full,'') as "aboutFull",
      u.avatar_url
    from tutor_profiles tp
    join users u on u.id = tp.user_id
    where tp.user_id=$1
  `,
    [id]
  );
  const tutor = tutorRes.rows[0];
  if (!tutor) return null;

  const subjectsRes = await query(
    'select subject from tutor_subjects where tutor_user_id=$1 order by subject',
    [id]
  );
  tutor.subject = subjectsRes.rows[0]?.subject || '';
  tutor.subjects = subjectsRes.rows.map((s) => s.subject);

  const reviewsRes = await query(
    `
    select author_name as author, rating, text
    from reviews
    where tutor_user_id=$1
    order by created_at desc
    limit 50
  `,
    [id]
  );
  tutor.reviews = reviewsRes.rows;

  const slotsRes = await query(
    `
    select start_ts, status
    from availability_slots
    where tutor_user_id=$1 and status='free'
    order by start_ts asc
    limit 4000
  `,
    [id]
  );
  tutor.availability = buildAvailabilityMap(slotsRes.rows);

  if (viewerUserId) {
    const viewerRes = await query('select role from users where id=$1', [viewerUserId]);
    const role = viewerRes.rows[0]?.role;
    tutor.canReview = Number(viewerUserId) !== Number(id) && role !== 'tutor';
    if (tutor.canReview) {
      const hr = await query(
        'select 1 from reviews where tutor_user_id=$1 and author_user_id=$2',
        [id, viewerUserId]
      );
      tutor.hasReviewed = hr.rowCount > 0;
    }
  }

  return tutor;
}

async function searchSuggestions(q, limit = 10) {
  const queryStr = (q || '').trim();
  if (!queryStr) return [];

  const pattern = `%${queryStr}%`;
  const suggestions = [];

  const subjects = [
    'Математика',
    'Русский язык',
    'Английский язык',
    'Программирование',
    'Химия',
    'Биология',
    'Физика',
    'Рисование',
    'Литература',
    'Обществознание'
  ];
  const subjectEmoji = {
    Математика: '🔢',
    'Русский язык': '📖',
    'Английский язык': '🇬🇧',
    Программирование: '💻',
    Химия: '🧪',
    Биология: '🧬',
    Физика: '⚛️',
    Рисование: '🎨',
    Литература: '📚',
    Обществознание: '🏛️'
  };

  const qLower = queryStr.toLowerCase();
  for (const s of subjects) {
    if (s.toLowerCase().includes(qLower)) {
      suggestions.push({ type: 'subject', text: s, label: `${subjectEmoji[s] || '📘'} ${s}` });
    }
  }

  const tutorsRes = await query(
    `
    select tp.user_id as id, tp.full_name as name,
      (select ts.subject from tutor_subjects ts where ts.tutor_user_id=tp.user_id limit 1) as subject
    from tutor_profiles tp
    where tp.full_name ilike $1
       or exists (
         select 1 from tutor_subjects ts
         where ts.tutor_user_id=tp.user_id and ts.subject ilike $1
       )
    order by tp.rating desc
    limit $2
  `,
    [pattern, limit]
  );

  for (const t of tutorsRes.rows) {
    suggestions.push({
      type: 'tutor',
      text: t.name,
      label: `👤 ${t.name} · ${t.subject || 'репетитор'}`,
      tutorId: t.id
    });
  }

  return suggestions.slice(0, limit);
}

async function listPopularTutors(limit = 10) {
  const res = await query(
    `
    select
      tp.user_id as id,
      tp.full_name as name,
      tp.experience_years as experience,
      tp.formats as format,
      tp.city,
      tp.price,
      tp.rating,
      coalesce(tp.about,'') as about,
      u.avatar_url,
      (select ts.subject from tutor_subjects ts where ts.tutor_user_id=tp.user_id limit 1) as subject
    from tutor_profiles tp
    join users u on u.id = tp.user_id
    order by tp.rating desc nulls last, tp.experience_years desc, tp.price asc
    limit $1
  `,
    [limit]
  );
  return res.rows;
}

module.exports = { listTutors, getTutorById, searchSuggestions, listPopularTutors };

