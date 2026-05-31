const { query } = require('../db');
const { slotToLocalParts, localSlotStart } = require('../utils/slotTime');

async function listLessonsForUser(userId, role, { scope = 'all' } = {}) {
  let timeFilter = '';
  if (scope === 'upcoming') {
    timeFilter = `and l.status = 'booked' and l.start_ts >= now()`;
  } else if (scope === 'archive') {
    timeFilter = `and (l.status = 'cancelled' or l.start_ts < now())`;
  }

  if (role === 'tutor') {
    const lessonsRes = await query(
      `
      select l.id, l.start_ts, l.end_ts, l.status, l.cancel_reason,
             coalesce(u.name, u.email, 'Ученик') as student_name,
             l.student_user_id,
             l.tutor_user_id
      from lessons l
      left join users u on u.id = l.student_user_id
      where l.tutor_user_id=$1 ${timeFilter}
      order by l.start_ts desc
      limit 100
    `,
      [userId]
    );
    return lessonsRes.rows;
  }

  const lessonsRes = await query(
    `
    select l.id, l.start_ts, l.end_ts, l.status, l.cancel_reason,
           tp.full_name as tutor_name,
           l.student_user_id,
           l.tutor_user_id
    from lessons l
    join tutor_profiles tp on tp.user_id = l.tutor_user_id
    where l.student_user_id=$1 ${timeFilter}
    order by l.start_ts desc
    limit 100
  `,
    [userId]
  );
  return lessonsRes.rows;
}

async function cancelLesson(lessonId, userId) {
  await query('begin');
  try {
    const lessonRes = await query(
      `
      select id, tutor_user_id, student_user_id, slot_id, status
      from lessons
      where id=$1
      for update
    `,
      [lessonId]
    );
    const lesson = lessonRes.rows[0];
    if (!lesson) {
      await query('rollback');
      const err = new Error('Занятие не найдено');
      err.status = 404;
      throw err;
    }

    if (lesson.tutor_user_id !== userId && lesson.student_user_id !== userId) {
      await query('rollback');
      const err = new Error('Нет прав на отмену');
      err.status = 403;
      throw err;
    }

    if (lesson.status === 'cancelled') {
      await query('rollback');
      return { ok: true };
    }

    await query(`update lessons set status='cancelled' where id=$1`, [lessonId]);
    if (lesson.slot_id) {
      await query(`update availability_slots set status='free' where id=$1`, [lesson.slot_id]);
    }

    await query('commit');
    return { ok: true };
  } catch (e) {
    await query('rollback');
    throw e;
  }
}

async function bookLesson({ userId, tutorUserId, startTs }) {
  const userRes = await query('select role from users where id=$1', [userId]);
  const role = userRes.rows[0]?.role;
  if (role !== 'student') {
    const err = new Error('Записываться могут только ученики');
    err.status = 403;
    throw err;
  }

  const start = new Date(startTs);
  if (Number.isNaN(start.getTime())) {
    const err = new Error('Некорректное время');
    err.status = 400;
    throw err;
  }

  const { date, hour } = slotToLocalParts(start);
  const slotStart = localSlotStart(date, hour);
  const slotEnd = new Date(slotStart);
  slotEnd.setHours(slotEnd.getHours() + 1);
  const slotIso = slotStart.toISOString();

  await query('begin');
  try {
    const slotRes = await query(
      `
      select id, status
      from availability_slots
      where tutor_user_id=$1 and start_ts=$2
      for update
    `,
      [tutorUserId, slotIso]
    );
    const slot = slotRes.rows[0];

    if (!slot) {
      await query('rollback');
      const err = new Error('Слот не найден');
      err.status = 404;
      throw err;
    }
    if (slot.status !== 'free') {
      await query('rollback');
      const err = new Error('Слот уже занят');
      err.status = 409;
      throw err;
    }

    await query(`update availability_slots set status='busy' where id=$1`, [slot.id]);

    const lessonRes = await query(
      `
      insert into lessons (tutor_user_id, student_user_id, child_id, slot_id, start_ts, end_ts, status)
      values ($1,$2,null,$3,$4,$5,'booked')
      returning id
    `,
      [tutorUserId, userId, slot.id, slotIso, slotEnd.toISOString()]
    );

    await query('commit');
    return { lessonId: lessonRes.rows[0].id };
  } catch (e) {
    await query('rollback');
    throw e;
  }
}

module.exports = { listLessonsForUser, bookLesson, cancelLesson };
