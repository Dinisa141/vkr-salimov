const SCHEDULE_TZ = 'Europe/Moscow';
const SLOT_HOURS = Array.from({ length: 24 }, (_, i) => i);

const MONTH_NAMES = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь'
];

const WEEKDAY_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function scheduleDateKey(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SCHEDULE_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(dt);
}

function localDateKey(d) {
  return scheduleDateKey(d instanceof Date ? d : new Date(d));
}

function mskSlotToIso(dateStr, hour) {
  return `${dateStr}T${String(hour).padStart(2, '0')}:00:00+03:00`;
}

function scheduleTimezoneHint() {
  const userTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const mskLabel =
    new Intl.DateTimeFormat('ru-RU', { timeZone: SCHEDULE_TZ, timeZoneName: 'short' })
      .formatToParts(new Date())
      .find((p) => p.type === 'timeZoneName')?.value || 'МСК';

  if (userTz === SCHEDULE_TZ) {
    return `Время указано по московскому (${mskLabel}).`;
  }

  const localLabel =
    new Intl.DateTimeFormat('ru-RU', { timeZoneName: 'short' })
      .formatToParts(new Date())
      .find((p) => p.type === 'timeZoneName')?.value || 'ваше местное';

  return `Слоты по московскому (${mskLabel}). В скобках у часов — ${localLabel} время на вашем устройстве.`;
}

function formatHourLabel(hour) {
  return `${String(hour).padStart(2, '0')}:00`;
}

function hourButtonTitle(hour, dateStr) {
  const msk = `${String(hour).padStart(2, '0')}:00 МСК`;
  if (!dateStr) return msk;
  const userTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (userTz === SCHEDULE_TZ) return msk;
  const local = new Date(mskSlotToIso(dateStr, hour)).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit'
  });
  return `${msk} · у вас ${local}`;
}

function weekdayMsk(dateStr) {
  const d = new Date(`${dateStr}T12:00:00+03:00`);
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: SCHEDULE_TZ, weekday: 'short' }).format(d);
  const map = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0 };
  return map[wd] ?? 1;
}

function formatDayLabel(dateStr) {
  const d = new Date(`${dateStr}T12:00:00+03:00`);
  return d.toLocaleDateString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: SCHEDULE_TZ
  });
}

function parseDateKey(dateStr) {
  return new Date(`${dateStr}T12:00:00+03:00`);
}

function isPastDate(dateStr) {
  const today = scheduleDateKey(new Date());
  return dateStr < today;
}

/**
 * Месячный календарь
 * options: { container, onSelect(dateKey), onMonthChange(year, month), getDayMeta(dateKey) => { hasFree, hasBusy, count } }
 */
class MonthCalendar {
  constructor(options) {
    this.container = options.container;
    this.onSelect = options.onSelect || (() => {});
    this.onMonthChange = options.onMonthChange || (() => {});
    this.getDayMeta = options.getDayMeta || (() => ({}));
    this.minSelectable = options.minSelectable !== false;

    const now = new Date();
    this.year = options.year ?? now.getFullYear();
    this.month = options.month ?? now.getMonth();
    this.selected = options.selected || scheduleDateKey(now);

    this._bindNav();
    this.render();
  }

  _bindNav() {
    this.container.addEventListener('click', (e) => {
      const prev = e.target.closest('[data-cal-prev]');
      const next = e.target.closest('[data-cal-next]');
      const cell = e.target.closest('[data-cal-day]');
      if (prev) {
        this.month -= 1;
        if (this.month < 0) {
          this.month = 11;
          this.year -= 1;
        }
        this.render();
        this.onMonthChange(this.year, this.month);
        return;
      }
      if (next) {
        this.month += 1;
        if (this.month > 11) {
          this.month = 0;
          this.year += 1;
        }
        this.render();
        this.onMonthChange(this.year, this.month);
        return;
      }
      if (cell && !cell.disabled) {
        const key = cell.dataset.calDay;
        this.selected = key;
        this.render();
        this.onSelect(key);
      }
    });
  }

  setSelected(dateKey) {
    this.selected = dateKey;
    const [y, m] = dateKey.split('-').map(Number);
    this.year = y;
    this.month = m - 1;
    this.render();
  }

  setMonth(year, month) {
    this.year = year;
    this.month = month;
    this.render();
  }

  render() {
    const firstKey = `${this.year}-${String(this.month + 1).padStart(2, '0')}-01`;
    const startPad = (weekdayMsk(firstKey) + 6) % 7;
    const daysInMonth = new Date(this.year, this.month + 1, 0).getDate();
    const today = scheduleDateKey(new Date());

    let cells = '';
    for (let i = 0; i < startPad; i++) {
      cells += '<span class="cal-cell cal-cell-empty"></span>';
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const key = `${this.year}-${String(this.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const meta = this.getDayMeta(key) || {};
      const past = this.minSelectable && isPastDate(key);
      const isToday = key === today;
      const isSelected = key === this.selected;
      const classes = ['cal-day'];
      if (isToday) classes.push('cal-today');
      if (isSelected) classes.push('cal-selected');
      if (meta.hasFree) classes.push('cal-has-free');
      if (meta.hasBusy) classes.push('cal-has-busy');
      if (past) classes.push('cal-past');

      const dot =
        meta.count > 0
          ? `<span class="cal-dot" title="${meta.count} слот(ов)"></span>`
          : '';

      cells += `<div class="cal-cell">
        <button type="button" class="${classes.join(' ')}" data-cal-day="${key}" ${
        past ? 'disabled' : ''
      }>
          <span class="cal-day-num">${day}</span>${dot}
        </button>
      </div>`;
    }

    this.container.innerHTML = `
      <div class="cal-header">
        <button type="button" class="cal-nav" data-cal-prev aria-label="Предыдущий месяц">‹</button>
        <span class="cal-title">${MONTH_NAMES[this.month]} ${this.year}</span>
        <button type="button" class="cal-nav" data-cal-next aria-label="Следующий месяц">›</button>
      </div>
      <div class="cal-weekdays">${WEEKDAY_SHORT.map((w) => `<span>${w}</span>`).join('')}</div>
      <div class="cal-grid">${cells}</div>
    `;
  }
}

/**
 * Сетка часов 00:00–23:00 (МСК)
 * mode: 'book' | 'edit'
 */
class HourGrid {
  constructor(options) {
    this.container = options.container;
    this.mode = options.mode || 'book';
    this.onToggle = options.onToggle;
    this.onBook = options.onBook;
    this.scheduleDate = options.scheduleDate || '';
    this.freeHours = new Set();
    this.busyHours = new Set();
    this.draftHours = new Set();
    this.container.addEventListener('click', (e) => this._onClick(e));
  }

  setScheduleDate(dateStr) {
    this.scheduleDate = dateStr || '';
  }

  setHours({ free = [], busy = [], draft = null }) {
    this.freeHours = new Set(free);
    this.busyHours = new Set(busy);
    if (draft) this.draftHours = new Set(draft);
    else if (this.mode === 'edit') this.draftHours = new Set(free);
    this.render();
  }

  getDraftHours() {
    return [...this.draftHours].sort((a, b) => a - b);
  }

  selectAll() {
    SLOT_HOURS.forEach((h) => {
      if (!this.busyHours.has(h)) this.draftHours.add(h);
    });
    this.render();
  }

  clearAll() {
    this.draftHours.clear();
    this.render();
  }

  _onClick(e) {
    const btn = e.target.closest('[data-hour]');
    if (!btn || btn.disabled) return;
    const hour = Number(btn.dataset.hour);

    if (this.mode === 'edit') {
      if (this.busyHours.has(hour)) return;
      if (this.draftHours.has(hour)) this.draftHours.delete(hour);
      else this.draftHours.add(hour);
      this.render();
      this.onToggle?.(this.getDraftHours());
      return;
    }

    if (btn.classList.contains('slot-free') && this.onBook) {
      this.container.querySelectorAll('[data-hour]').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
      this.onBook(hour);
    }
  }

  render() {
    const title = this.container.dataset.title || '';
    const dateStr = this.scheduleDate || this.container.dataset.scheduleDate || '';
    this.container.innerHTML = `
      ${title ? `<p class="hour-grid-label">${title}</p>` : ''}
      <div class="hour-grid-inner hour-grid-full">
        ${SLOT_HOURS.map((h) => {
          const label = formatHourLabel(h);
          const title = hourButtonTitle(h, dateStr);
          if (this.mode === 'edit') {
            const busy = this.busyHours.has(h);
            const on = this.draftHours.has(h);
            const cls = busy ? 'hour-busy' : on ? 'hour-on' : 'hour-off';
            return `<button type="button" class="hour-btn ${cls}" data-hour="${h}" title="${title}" ${
              busy ? 'disabled' : ''
            }>${label}</button>`;
          }
          const free = this.freeHours.has(h);
          return `<button type="button" class="hour-btn slot ${free ? 'slot-free' : 'slot-busy'}" data-hour="${h}" title="${title}" ${
            free ? '' : 'disabled'
          }>${label}</button>`;
        }).join('')}
      </div>
      <p class="hour-tz-hint muted">${scheduleTimezoneHint()}</p>
    `;
  }
}
