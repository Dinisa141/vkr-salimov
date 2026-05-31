const { query } = require('../db');

async function canMessage(userId, toUserId) {
  const res = await query(
    `
    select 1 from lessons
    where (
        (tutor_user_id = $1 and student_user_id = $2)
        or (tutor_user_id = $2 and student_user_id = $1)
      )
    limit 1
  `,
    [userId, toUserId]
  );
  return res.rowCount > 0;
}

async function listConversations(userId) {
  const res = await query(
    `
    with partners as (
      select distinct
        case when tutor_user_id = $1 then student_user_id else tutor_user_id end as partner_id
      from lessons
      where tutor_user_id = $1 or student_user_id = $1
    ),
    last_msg as (
      select distinct on (partner_id)
        partner_id,
        m.id,
        m.body,
        m.from_user_id,
        m.created_at,
        m.read_at
      from partners p
      join messages m on (
        (m.from_user_id = $1 and m.to_user_id = p.partner_id)
        or (m.from_user_id = p.partner_id and m.to_user_id = $1)
      )
      order by partner_id, m.created_at desc
    )
    select
      p.partner_id as id,
      coalesce(u.name, u.email, tp.full_name, 'Пользователь') as name,
      u.role,
      lm.body as last_body,
      lm.created_at as last_at,
      (
        select count(*)::int from messages um
        where um.to_user_id = $1 and um.from_user_id = p.partner_id and um.read_at is null
      ) as unread
    from partners p
    join users u on u.id = p.partner_id
    left join tutor_profiles tp on tp.user_id = p.partner_id
    left join last_msg lm on lm.partner_id = p.partner_id
    where p.partner_id is not null
    order by lm.created_at desc nulls last, name asc
  `,
    [userId]
  );
  return res.rows;
}

async function getThread(userId, partnerId) {
  const ok = await canMessage(userId, partnerId);
  if (!ok) {
    const err = new Error('Нет общих занятий для переписки');
    err.status = 403;
    throw err;
  }

  await query(
    `
    update messages set read_at = now()
    where to_user_id = $1 and from_user_id = $2 and read_at is null
  `,
    [userId, partnerId]
  );

  const res = await query(
    `
    select id, from_user_id, to_user_id, body, created_at, read_at
    from messages
    where (from_user_id = $1 and to_user_id = $2)
       or (from_user_id = $2 and to_user_id = $1)
    order by created_at asc
    limit 200
  `,
    [userId, partnerId]
  );
  return res.rows;
}

async function sendMessage(userId, { toUserId, body, lessonId = null }) {
  const text = String(body || '').trim();
  if (!text) {
    const err = new Error('Введите сообщение');
    err.status = 400;
    throw err;
  }
  const to = Number(toUserId);
  if (!to || to === userId) {
    const err = new Error('Некорректный получатель');
    err.status = 400;
    throw err;
  }

  const ok = await canMessage(userId, to);
  if (!ok) {
    const err = new Error('Переписка доступна только с участниками ваших занятий');
    err.status = 403;
    throw err;
  }

  const res = await query(
    `
    insert into messages (from_user_id, to_user_id, lesson_id, body)
    values ($1,$2,$3,$4)
    returning id, from_user_id, to_user_id, body, created_at
  `,
    [userId, to, lessonId || null, text.slice(0, 2000)]
  );
  return res.rows[0];
}

async function unreadCount(userId) {
  const res = await query(
    'select count(*)::int as c from messages where to_user_id=$1 and read_at is null',
    [userId]
  );
  return res.rows[0].c;
}

module.exports = { listConversations, getThread, sendMessage, unreadCount, canMessage };
