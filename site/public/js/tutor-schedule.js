/** Расписание репетитора в личном кабинете */
function initTutorSchedule() {
  const root = document.getElementById('tutor-schedule');
  if (!root) return;

  const calEl = document.getElementById('tutor-cal-month');
  const hoursEl = document.getElementById('tutor-hour-grid');
  const dayLabel = document.getElementById('tutor-selected-day');
  const saveBtn = document.getElementById('tutor-save-slots');
  const templateToggle = document.getElementById('template-toggle');
  const templatePanel = document.getElementById('template-panel');

  let byDate = {};
  let selectedDate = localDateKey(new Date());
  let saving = false;

  const hourGrid = new HourGrid({
    container: hoursEl,
    mode: 'edit',
    onToggle: () => {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Сохранить изменения';
    }
  });

  function dayMeta(dateKey) {
    const d = byDate[dateKey];
    if (!d) return {};
    const count = (d.free?.length || 0) + (d.busy?.length || 0);
    return {
      hasFree: (d.free?.length || 0) > 0,
      hasBusy: (d.busy?.length || 0) > 0,
      count
    };
  }

  function monthRange(year, month) {
    const from = localDateKey(new Date(year, month, 1));
    const to = localDateKey(new Date(year, month + 1, 0));
    return { from, to };
  }

  async function loadRange(from, to) {
    const data = await apiJson(`/api/tutor/availability?from=${from}&to=${to}`);
    byDate = { ...byDate, ...data.byDate };
    calendar.render();
    showDay(selectedDate);
  }

  const calendar = new MonthCalendar({
    container: calEl,
    selected: selectedDate,
    getDayMeta: dayMeta,
    minSelectable: true,
    onSelect: (key) => {
      selectedDate = key;
      showDay(key);
    },
    onMonthChange: (year, month) => {
      const { from, to } = monthRange(year, month);
      loadRange(from, to).catch(() => showToast('Не удалось загрузить календарь', 'error'));
    }
  });

  function showDay(dateKey) {
    selectedDate = dateKey;
    if (dayLabel) dayLabel.textContent = formatDayLabel(dateKey);
    hourGrid.setScheduleDate(dateKey);
    const d = byDate[dateKey] || { free: [], busy: [] };
    hourGrid.setHours({ free: d.free || [], busy: d.busy || [] });
    saveBtn.disabled = isPastDate(dateKey);
    saveBtn.textContent = isPastDate(dateKey) ? 'Прошедший день' : 'Сохранить слоты';
  }

  saveBtn?.addEventListener('click', async () => {
    if (saving || isPastDate(selectedDate)) return;
    saving = true;
    saveBtn.disabled = true;
    saveBtn.textContent = 'Сохранение…';
    try {
      const hours = hourGrid.getDraftHours();
      const data = await apiJson('/api/tutor/availability/day', {
        method: 'PUT',
        body: JSON.stringify({ date: selectedDate, hours })
      });
      byDate = { ...byDate, ...data.byDate };
      showToast(
        `Сохранено: +${data.created || 0} / −${data.removed || 0} слотов`,
        'success'
      );
      calendar.render();
      showDay(selectedDate);
    } catch (e) {
      showToast(e.message, 'error');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Сохранить слоты';
    } finally {
      saving = false;
    }
  });

  document.getElementById('tutor-select-all')?.addEventListener('click', () => {
    hourGrid.selectAll();
    saveBtn.disabled = false;
    saveBtn.textContent = 'Сохранить изменения';
  });
  document.getElementById('tutor-clear-all')?.addEventListener('click', () => {
    hourGrid.clearAll();
    saveBtn.disabled = false;
    saveBtn.textContent = 'Сохранить изменения';
  });

  templateToggle?.addEventListener('click', () => {
    const open = templatePanel.hidden;
    templatePanel.hidden = !open;
    templateToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  document.getElementById('template-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const days = fd.getAll('days').map(Number).filter((n) => !Number.isNaN(n));
    const hours = fd.getAll('hours').map(Number).filter((n) => !Number.isNaN(n));
    const weeks = Number(fd.get('weeks')) || 4;
    if (!days.length || !hours.length) {
      showToast('Выберите дни недели и часы', 'warn');
      return;
    }
    try {
      const data = await apiJson('/api/tutor/availability/generate', {
        method: 'POST',
        body: JSON.stringify({ days, hours, weeks })
      });
      showToast(`Шаблон: создано ${data.created} слотов`, 'success');
      const now = new Date();
      const { from, to } = monthRange(now.getFullYear(), now.getMonth());
      await loadRange(from, to);
      const next = monthRange(now.getFullYear(), now.getMonth() + 1);
      await loadRange(next.from, next.to);
      calendar.render();
      showDay(selectedDate);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  const now = new Date();
  const { from, to } = monthRange(now.getFullYear(), now.getMonth());
  loadRange(from, to).catch(() => showToast('Не удалось загрузить расписание', 'error'));

  const templateHoursRow = document.getElementById('template-hours-row');
  if (templateHoursRow && typeof SLOT_HOURS !== 'undefined') {
    const defaultChecked = new Set([9, 10, 14, 15, 19, 20]);
    templateHoursRow.innerHTML =
      '<span class="field-label">Часы (МСК)</span>' +
      SLOT_HOURS.map(
        (h) =>
          `<label class="radio-pill radio-pill-sm"><input type="checkbox" name="hours" value="${h}"${
            defaultChecked.has(h) ? ' checked' : ''
          }><span>${String(h).padStart(2, '0')}</span></label>`
      ).join('');
  }
}
