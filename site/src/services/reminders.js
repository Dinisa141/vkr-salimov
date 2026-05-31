const { query } = require('../db');

/** Занятия через ~30 минут — напоминание в чат-бот */
async function getDueReminders() {
  const res = await query(
    `
    select
      l.id as lesson_id,
      l.start_ts,
      l.tutor_user_id,
      l.student_user_id,
      tp.full_name as tutor_name,
      coalesce(u.name, u.email, 'Ученик') as student_name,
      u.telegram_id as student_telegram_id,
      tu.telegram_id as tutor_telegram_id
    from lessons l
    join tutor_profiles tp on tp.user_id = l.tutor_user_id
    left join users u on u.id = l.student_user_id
    left join users tu on tu.id = l.tutor_user_id
    left join lesson_reminders lr on lr.lesson_id = l.id
    where l.status = 'booked'
      and lr.lesson_id is null
      and l.start_ts > now() + interval '25 minutes'
      and l.start_ts <= now() + interval '35 minutes'
  `
  );

  const notifications = [];
  for (const row of res.rows) {
    const start = new Date(row.start_ts);
    const when = start.toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
    const base = `⏰ <b>Напоминание</b>\nЧерез ~30 мин занятие: <b>${when}</b>`;

    if (row.student_telegram_id) {
      notifications.push({
        lessonId: row.lesson_id,
        telegramId: Number(row.student_telegram_id),
        text: `${base}\nРепетитор: <i>${row.tutor_name}</i>`
      });
    }
    if (row.tutor_telegram_id) {
      notifications.push({
        lessonId: row.lesson_id,
        telegramId: Number(row.tutor_telegram_id),
        text: `${base}\nУченик: <i>${row.student_name}</i>`
      });
    }
  }
  return notifications;
}

async function markReminderSent(lessonId) {
  await query(
    `
    insert into lesson_reminders (lesson_id)
    values ($1)
    on conflict do nothing
  `,
    [lessonId]
  );
}

module.exports = { getDueReminders, markReminderSent };
