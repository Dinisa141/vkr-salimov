const { query } = require('../db');
const { slotToLocalParts, localDayBounds, localSlotStart } = require('../utils/slotTime');

const HOUR_MIN = 0;
const HOUR_MAX = 23;

async function listTutorSlots(tutorId, fromDate, toDate) {
  const from = localDayBounds(fromDate).start;
  const to = localDayBounds(toDate).end;

  const res = await query(
    `
    select id, start_ts, status
    from availability_slots
    where tutor_user_id=$1 and start_ts >= $2 and start_ts < $3
    order by start_ts asc
  `,
    [tutorId, from.toISOString(), to.toISOString()]
  );

  const byDate = {};
  for (const row of res.rows) {
    const { date, hour } = slotToLocalParts(row.start_ts);
    if (!byDate[date]) byDate[date] = { free: [], busy: [], slots: [] };
    byDate[date].slots.push({ id: row.id, hour, status: row.status });
    if (row.status === 'free') byDate[date].free.push(hour);
    else byDate[date].busy.push(hour);
  }
  return { byDate };
}

async function setDaySlots(tutorId, dateStr, hours) {
  const wanted = new Set(
    (hours || [])
      .map(Number)
      .filter((h) => h >= HOUR_MIN && h <= HOUR_MAX)
  );

  const { start, end } = localDayBounds(dateStr);
  const existing = await query(
    `
    select id, start_ts, status
    from availability_slots
    where tutor_user_id=$1 and start_ts >= $2 and start_ts < $3
  `,
    [tutorId, start.toISOString(), end.toISOString()]
  );

  const byHour = new Map();
  for (const row of existing.rows) {
    const { hour } = slotToLocalParts(row.start_ts);
    byHour.set(hour, row);
  }

  let created = 0;
  let removed = 0;

  for (let h = HOUR_MIN; h <= HOUR_MAX; h++) {
    const row = byHour.get(h);
    if (wanted.has(h)) {
      if (!row) {
        const slotStart = localSlotStart(dateStr, h);
        const slotEnd = new Date(slotStart);
        slotEnd.setHours(slotEnd.getHours() + 1);
        const ins = await query(
          `
          insert into availability_slots (tutor_user_id, start_ts, end_ts, status)
          values ($1,$2,$3,'free')
          on conflict (tutor_user_id, start_ts) do nothing
        `,
          [tutorId, slotStart.toISOString(), slotEnd.toISOString()]
        );
        if (ins.rowCount) created += 1;
      }
    } else if (row && row.status === 'free') {
      const del = await query('delete from availability_slots where id=$1 and status=$2', [
        row.id,
        'free'
      ]);
      if (del.rowCount) removed += 1;
    }
  }

  return { created, removed };
}

async function generateWeeklySlots(tutorId, { days = [], hours = [], weeks = 2 }) {
  const dayList = Array.isArray(days) ? days.map(Number) : [];
  const hourList = Array.isArray(hours) ? hours.map(Number) : [];
  const w = Math.min(Math.max(Number(weeks) || 2, 1), 8);

  if (!dayList.length || !hourList.length) {
    throw new Error('Укажите дни и часы');
  }

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + w * 7);

  let created = 0;
  for (let d = new Date(start); d < end; d.setDate(d.getDate() + 1)) {
    const dow = d.getDay();
    const iso = dow === 0 ? 7 : dow;
    if (!dayList.includes(iso) && !dayList.includes(dow)) continue;

    const dateStr = slotToLocalParts(d).date;
    for (const h of hourList) {
      if (h < HOUR_MIN || h > HOUR_MAX) continue;
      const slotStart = localSlotStart(dateStr, h);
      const slotEnd = new Date(slotStart);
      slotEnd.setHours(slotEnd.getHours() + 1);
      const ins = await query(
        `
        insert into availability_slots (tutor_user_id, start_ts, end_ts, status)
        values ($1,$2,$3,'free')
        on conflict (tutor_user_id, start_ts) do nothing
      `,
        [tutorId, slotStart.toISOString(), slotEnd.toISOString()]
      );
      if (ins.rowCount) created += 1;
    }
  }
  return { created };
}

function buildAvailabilityMap(rows) {
  const availability = {};
  for (const row of rows) {
    const { date, hour } = slotToLocalParts(row.start_ts);
    if (!availability[date]) availability[date] = [];
    if (row.status === 'free') availability[date].push(hour);
  }
  for (const d of Object.keys(availability)) {
    availability[d].sort((a, b) => a - b);
  }
  return availability;
}

module.exports = {
  listTutorSlots,
  setDaySlots,
  generateWeeklySlots,
  buildAvailabilityMap,
  HOUR_MIN,
  HOUR_MAX
};
