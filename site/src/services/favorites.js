const { query } = require('../db');

async function listFavorites(userId) {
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
    from favorite_tutors f
    join tutor_profiles tp on tp.user_id = f.tutor_user_id
    join users u on u.id = tp.user_id
    where f.user_id = $1
    order by f.created_at desc
  `,
    [userId]
  );
  return res.rows;
}

async function addFavorite(userId, tutorUserId) {
  if (Number(userId) === Number(tutorUserId)) {
    const err = new Error('Нельзя добавить себя в избранное');
    err.status = 400;
    throw err;
  }
  const tutor = await query('select 1 from tutor_profiles where user_id=$1', [tutorUserId]);
  if (!tutor.rowCount) {
    const err = new Error('Репетитор не найден');
    err.status = 404;
    throw err;
  }
  await query(
    `
    insert into favorite_tutors (user_id, tutor_user_id)
    values ($1,$2)
    on conflict do nothing
  `,
    [userId, tutorUserId]
  );
}

async function removeFavorite(userId, tutorUserId) {
  await query('delete from favorite_tutors where user_id=$1 and tutor_user_id=$2', [
    userId,
    tutorUserId
  ]);
}

async function isFavorite(userId, tutorUserId) {
  const res = await query(
    'select 1 from favorite_tutors where user_id=$1 and tutor_user_id=$2',
    [userId, tutorUserId]
  );
  return res.rowCount > 0;
}

async function listFavoriteIds(userId) {
  const res = await query('select tutor_user_id from favorite_tutors where user_id=$1', [userId]);
  return new Set(res.rows.map((r) => Number(r.tutor_user_id)));
}

module.exports = { listFavorites, addFavorite, removeFavorite, isFavorite, listFavoriteIds };
