/** Слоты хранятся в UTC; дата и час интерпретируются в Europe/Moscow (МСК, UTC+3) */
const MSK = 'Europe/Moscow';

function slotToMskParts(value) {
  const d = value instanceof Date ? value : new Date(value);
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: MSK,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
  let hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: MSK,
      hour: 'numeric',
      hour12: false
    }).format(d)
  );
  if (hour === 24) hour = 0;
  return { date, hour };
}

function mskDayBounds(dateStr) {
  const start = new Date(`${dateStr}T00:00:00+03:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

function mskSlotStart(dateStr, hour) {
  return new Date(`${dateStr}T${String(hour).padStart(2, '0')}:00:00+03:00`);
}

module.exports = {
  slotToLocalParts: slotToMskParts,
  localDayBounds: mskDayBounds,
  localSlotStart: mskSlotStart,
  slotToMskParts,
  mskDayBounds,
  mskSlotStart,
  MSK
};
