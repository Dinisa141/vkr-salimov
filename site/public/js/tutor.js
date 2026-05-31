let currentTutor = null;
let selectedRating = 5;

function updateBookingRoleHint() {
  const hint = document.getElementById('booking-role-hint');
  if (!hint) return;
  const user = getStoredUser();
  if (!user) {
    hint.textContent = 'Войдите как ученик, чтобы записаться.';
    hint.hidden = false;
    return;
  }
  if (user.role === 'tutor') {
    hint.textContent = 'Репетиторы не могут записываться на занятия. Войдите под учеником.';
    hint.hidden = false;
    return;
  }
  if (user.role !== 'student') {
    hint.textContent = 'Записываться могут только ученики.';
    hint.hidden = false;
    return;
  }
  hint.hidden = true;
}

function formatLabel(tutor) {
  if (tutor.format === 'online') return 'Онлайн';
  if (tutor.format === 'offline') return `Оффлайн · ${tutor.city}`;
  return `Онлайн и оффлайн · ${tutor.city}`;
}

function starsHtml(rating) {
  const full = Math.round(rating);
  let html = '<span class="stars">';
  for (let i = 1; i <= 5; i++) {
    html += `<span class="star ${i <= full ? 'filled' : ''}">★</span>`;
  }
  html += `<span class="rating-num">${Number(rating).toFixed(1)}</span></span>`;
  return html;
}

function renderReviews(reviews) {
  const list = document.getElementById('reviews-list');
  const countEl = document.getElementById('reviews-count');
  const n = reviews?.length || 0;
  if (countEl) countEl.textContent = n ? `(${n})` : '';

  if (!n) {
    list.innerHTML = '<p class="muted empty-inline">Отзывов пока нет — будьте первым.</p>';
    return;
  }
  list.innerHTML = reviews
    .map(
      (r) => `
    <article class="review-card">
      <div class="review-head">
        <strong>${escapeHtml(r.author)}</strong>
        ${starsHtml(r.rating)}
      </div>
      <p>${escapeHtml(r.text)}</p>
    </article>
  `
    )
    .join('');
}

function updateReviewUi(tutor) {
  const formWrap = document.getElementById('review-form-wrap');
  const loginHint = document.getElementById('review-login-hint');
  const doneHint = document.getElementById('review-done-hint');

  formWrap.hidden = true;
  loginHint.hidden = true;
  doneHint.hidden = true;

  const user = getStoredUser();
  if (!user) {
    loginHint.hidden = false;
    return;
  }
  if (tutor.hasReviewed) {
    doneHint.hidden = false;
    return;
  }
  if (tutor.canReview) {
    formWrap.hidden = false;
  }
}

function bindStarPicker() {
  const picker = document.getElementById('star-picker');
  const hidden = document.getElementById('review-rating');
  if (!picker) return;

  function paint(val) {
    selectedRating = val;
    hidden.value = String(val);
    picker.querySelectorAll('.star-pick').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.value) <= val);
    });
  }

  picker.querySelectorAll('.star-pick').forEach((btn) => {
    btn.addEventListener('click', () => paint(Number(btn.dataset.value)));
    btn.addEventListener('mouseenter', () => {
      const v = Number(btn.dataset.value);
      picker.querySelectorAll('.star-pick').forEach((b) => {
        b.classList.toggle('hover', Number(b.dataset.value) <= v);
      });
    });
  });
  picker.addEventListener('mouseleave', () => {
    picker.querySelectorAll('.star-pick').forEach((b) => b.classList.remove('hover'));
    paint(selectedRating);
  });
  paint(5);
}

function bindReviewForm(tutorId) {
  const form = document.getElementById('review-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const text = String(fd.get('text') || '').trim();
    const rating = Number(fd.get('rating'));

    try {
      const { res, data } = await apiFetch(`/api/tutors/${tutorId}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating, text })
      });
      if (res.status === 401) {
        showToast('Войдите, чтобы оставить отзыв', 'warn');
        openModal('login-modal');
        return;
      }
      if (!res.ok) {
        showToast(data.error || 'Не удалось отправить отзыв', 'error');
        return;
      }
      currentTutor = data.tutor;
      document.getElementById('tutor-meta').innerHTML =
        starsHtml(currentTutor.rating) +
        `<span class="tutor-price">${Number(currentTutor.price).toLocaleString('ru-RU')} ₽ / урок</span>`;
      renderReviews(currentTutor.reviews);
      updateReviewUi(currentTutor);
      form.reset();
      bindStarPicker();
      showToast('Отзыв опубликован', 'success');
    } catch {
      showToast('Ошибка сети', 'error');
    }
  });
}

function renderCalendar(tutor) {
  const calEl = document.getElementById('book-cal-month');
  const slotsEl = document.getElementById('time-slots');
  const dayTitle = document.getElementById('selected-day-title');
  const tutorId = new URLSearchParams(location.search).get('id');
  const availability = tutor.availability || {};

  const futureWithSlots = Object.keys(availability)
    .filter((d) => !isPastDate(d) && availability[d]?.length)
    .sort();
  let selectedDay = futureWithSlots[0] || localDateKey(new Date());

  function dayMeta(dateKey) {
    const hrs = availability[dateKey] || [];
    return { hasFree: hrs.length > 0, count: hrs.length };
  }

  function showDay(day) {
    selectedDay = day;
    dayTitle.textContent = formatDayLabel(day);
    hourGrid.setScheduleDate(day);
    hourGrid.setHours({ free: availability[day] || [] });
    const hint = document.getElementById('booking-hint');
    if (!(availability[day] || []).length) {
      hint.textContent = 'На этот день свободных слотов нет.';
    } else {
      hint.textContent = 'Выберите час, затем подтвердите запись.';
    }
  }

  const hourGrid = new HourGrid({
    container: slotsEl,
    mode: 'book',
    onBook: async (hour) => {
      const user = getStoredUser();
      if (user?.role === 'tutor') {
        showToast('Записываться могут только ученики', 'warn');
        return;
      }
      if (user?.role !== 'student') {
        showToast('Записываться могут только ученики', 'warn');
        return;
      }

      const hint = document.getElementById('booking-hint');
      const timeLabel = `${String(hour).padStart(2, '0')}:00 МСК`;
      const price = currentTutor?.price
        ? `${Number(currentTutor.price).toLocaleString('ru-RU')} ₽`
        : '';

      const bookData = await confirmAction({
        title: 'Подтвердите запись',
        message: `
          <p><strong>${escapeHtml(currentTutor.name)}</strong></p>
          <p>${escapeHtml(formatDayLabel(selectedDay))}, ${timeLabel}</p>
          ${price ? `<p>Стоимость урока: <strong>${price}</strong></p>` : ''}
          <p class="muted">После подтверждения слот будет занят.</p>
        `,
        confirmText: 'Записаться',
        cancelText: 'Отмена'
      });

      if (!bookData) {
        hint.textContent = 'Запись отменена.';
        return;
      }

      try {
        const payload = { tutorId, startTs: mskSlotToIso(selectedDay, hour) };

        const { res, data } = await apiFetch('/api/lessons/book', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        if (res.status === 401) {
          showToast('Войдите или зарегистрируйтесь, чтобы записаться', 'warn');
          openModal('login-modal');
          return;
        }
        if (!res.ok) {
          showToast(data.error || 'Не удалось записаться', 'error');
          return;
        }
        showToast('Занятие записано — смотрите в личном кабинете', 'success');
        hint.textContent = 'Запись создана. Откройте «Личный кабинет» → «Мои занятия».';
        availability[selectedDay] = (availability[selectedDay] || []).filter((x) => x !== hour);
        calendar.render();
        showDay(selectedDay);
      } catch {
        showToast('Ошибка сети', 'error');
      }
    }
  });

  const calendar = new MonthCalendar({
    container: calEl,
    selected: selectedDay,
    getDayMeta: dayMeta,
    minSelectable: true,
    onSelect: showDay
  });

  showDay(selectedDay);
}

async function loadTutor() {
  const id = new URLSearchParams(location.search).get('id');
  if (!id) {
    location.href = '/';
    return;
  }

  updateBookingRoleHint();

  const { res, data: tutor } = await apiFetch('/api/tutors/' + id);
  if (!res.ok) {
    location.href = '/';
    return;
  }

  currentTutor = tutor;
  document.title = tutor.name + ' — ПроРепетиторов';
  document.getElementById('tutor-photo').src = avatarUrl(tutor.name, tutor.avatar_url, 240);
  document.getElementById('tutor-photo').alt = tutor.name;
  document.getElementById('tutor-name').textContent = tutor.name;

  const favBtn = document.getElementById('tutor-fav-btn');
  if (favBtn && typeof refreshFavoriteIds === 'function') {
    await refreshFavoriteIds();
    const on = isFavoriteTutor(tutor.id);
    favBtn.classList.toggle('active', on);
    favBtn.textContent = on ? '★' : '☆';
    favBtn.onclick = async () => {
      try {
        const nowOn = await toggleFavorite(tutor.id);
        favBtn.classList.toggle('active', nowOn);
        favBtn.textContent = nowOn ? '★' : '☆';
      } catch (err) {
        showToast(err.message || 'Не удалось обновить избранное', 'error');
      }
    };
  }

  document.getElementById('tutor-subject').textContent =
    tutor.subject + ' · стаж ' + tutor.experience + ' лет';
  document.getElementById('tutor-about').textContent = tutor.aboutFull || tutor.about || '';
  document.getElementById('tutor-meta').innerHTML =
    starsHtml(tutor.rating) +
    `<span class="tutor-price">${Number(tutor.price).toLocaleString('ru-RU')} ₽ / урок</span>`;
  document.getElementById('tutor-format').textContent = formatLabel(tutor);

  renderReviews(tutor.reviews);
  updateReviewUi(tutor);
  renderCalendar(tutor);
  bindStarPicker();
  bindReviewForm(id);
}

document.addEventListener('DOMContentLoaded', loadTutor);
