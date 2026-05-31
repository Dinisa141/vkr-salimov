const { query } = require('../db');

async function recalcTutorRating(tutorUserId) {
  await query(
    `
    update tutor_profiles
    set rating = coalesce(
      (select round(avg(rating)::numeric, 1) from reviews where tutor_user_id=$1),
      0
    )
    where user_id=$1
  `,
    [tutorUserId]
  );
}

async function addReview({ tutorUserId, authorUserId, authorName, rating, text }) {
  const r = Math.round(Number(rating));
  if (r < 1 || r > 5) throw new Error('Оценка от 1 до 5');
  const trimmed = String(text || '').trim();
  if (trimmed.length < 5) throw new Error('Отзыв слишком короткий (минимум 5 символов)');

  const exists = await query(
    `select 1 from reviews where tutor_user_id=$1 and author_user_id=$2`,
    [tutorUserId, authorUserId]
  );
  if (exists.rowCount) throw new Error('Вы уже оставляли отзыв этому репетитору');

  await query(
    `
    insert into reviews (tutor_user_id, author_user_id, author_name, rating, text)
    values ($1,$2,$3,$4,$5)
  `,
    [tutorUserId, authorUserId, authorName, r, trimmed]
  );

  await recalcTutorRating(tutorUserId);
}

module.exports = { addReview, recalcTutorRating };
