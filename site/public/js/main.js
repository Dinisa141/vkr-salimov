const SUBJECTS = (window.SUBJECTS_LIST || []).map((s) => s.name);

function formatLabel(tutor) {
  if (tutor.format === 'online') return 'Онлайн';
  if (tutor.format === 'offline') return `Оффлайн · ${tutor.city}`;
  return `Онлайн и оффлайн · ${tutor.city}`;
}

function starsHtml(rating) {
  const r = Number(rating) || 0;
  const full = Math.round(r);
  let html = '<span class="stars" aria-label="Оценка ' + r + '">';
  for (let i = 1; i <= 5; i++) {
    html += `<span class="star ${i <= full ? 'filled' : ''}">★</span>`;
  }
  html += `<span class="rating-num">${r.toFixed(1)}</span></span>`;
  return html;
}

function renderTutorCard(tutor) {
  const article = document.createElement('article');
  article.className = 'tutor-card';
  const favBtn =
    typeof favoriteBtnHtml === 'function' ? favoriteBtnHtml(tutor.id, true) : '';
  article.innerHTML = `
    <img class="tutor-photo" src="${avatarUrl(tutor.name, tutor.avatar_url, 160)}" alt="${escapeHtml(tutor.name)}" width="140" height="140">
    <div class="tutor-info">
      <div class="tutor-name-row">
        <h3 class="tutor-name">${tutor.name}</h3>
        ${favBtn}
      </div>
      <p class="tutor-subject">${tutor.subject || 'Репетитор'} · стаж ${tutor.experience} лет</p>
      <p class="tutor-about">${tutor.about}</p>
      <div class="tutor-meta">
        ${starsHtml(tutor.rating)}
        <span class="tutor-price">${Number(tutor.price).toLocaleString('ru-RU')} ₽ / урок</span>
      </div>
      <p class="tutor-format">${formatLabel(tutor)}</p>
      <a href="/tutor.html?id=${tutor.id}" class="btn btn-sm">Выбрать даты</a>
    </div>
  `;
  if (typeof bindFavoriteButtons === 'function') bindFavoriteButtons(article);
  return article;
}

function renderTutorList(container, tutors, emptyEl) {
  if (!container) return;
  container.innerHTML = '';
  if (!tutors?.length) {
    if (emptyEl) emptyEl.hidden = false;
    return;
  }
  if (emptyEl) emptyEl.hidden = true;
  tutors.forEach((t) => container.appendChild(renderTutorCard(t)));
}

async function fetchRecommendations() {
  const { res, data } = await apiFetch('/api/recommendations');
  if (!res.ok) return [];
  return Array.isArray(data) ? data : [];
}

async function fetchTutors(params) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) qs.set(k, v);
  });
  const { res, data } = await apiFetch('/api/tutors?' + qs.toString());
  if (!res.ok) throw new Error(data.error || 'Ошибка поиска');
  return Array.isArray(data) ? data : [];
}

function getFilterParams() {
  const form = document.getElementById('search-form');
  const fd = form ? new FormData(form) : new FormData();
  const format = fd.get('format');
  const headerQ = document.getElementById('header-q')?.value?.trim() || '';
  return {
    q: headerQ || fd.get('q')?.trim() || '',
    subject: fd.get('subject') || '',
    experience: fd.get('experience') || '',
    format: format || '',
    city: format === 'offline' ? fd.get('city')?.trim() || '' : '',
    priceMax: fd.get('priceMax') || ''
  };
}

function showFiltersPanel() {
  const panel = document.getElementById('search-panel');
  const home = document.getElementById('home-content');
  if (!panel) return;
  panel.hidden = false;
  if (home) home.classList.add('home-compact');
}

async function runSearch() {
  const list = document.getElementById('tutors-list');
  const empty = document.getElementById('tutors-empty');
  const resultsPanel = document.getElementById('results-panel');

  if (!list || !resultsPanel) return;

  showFiltersPanel();
  resultsPanel.hidden = false;
  list.innerHTML = '<p class="loading">Загрузка...</p>';
  if (empty) empty.hidden = true;

  try {
    const tutors = await fetchTutors(getFilterParams());
    renderTutorList(list, tutors, empty);
    resultsPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    list.innerHTML = `<p class="empty-msg">${err.message}</p>`;
  }
}

function toggleCityField() {
  const format = document.querySelector('#search-form input[name="format"]:checked')?.value;
  const wrap = document.getElementById('city-field');
  if (wrap) wrap.hidden = format !== 'offline';
}

function initFilters() {
  const subjectSelect = document.getElementById('filter-subject');
  if (subjectSelect) {
    SUBJECTS.forEach((s) => {
      const opt = document.createElement('option');
      opt.value = s;
      opt.textContent = s;
      subjectSelect.appendChild(opt);
    });
  }

  document.getElementById('search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    runSearch();
  });

  document.querySelectorAll('#search-form input[name="format"]').forEach((r) => {
    r.addEventListener('change', toggleCityField);
  });

  toggleCityField();
}

let suggestTimer;
async function fetchSearchSuggestions(q) {
  const { res, data } = await apiFetch('/api/tutors/suggest?q=' + encodeURIComponent(q));
  if (!res.ok) return [];
  return data.suggestions || [];
}

function showSuggestions(items) {
  const box = document.getElementById('search-suggestions');
  const input = document.getElementById('header-q');
  if (!box || !input) return;

  if (!items.length) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }

  box.innerHTML = items
    .map(
      (item, i) => `
    <button type="button" class="search-suggestion" data-idx="${i}">
      ${item.label}
    </button>
  `
    )
    .join('');
  box.hidden = false;

  box.querySelectorAll('.search-suggestion').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = items[Number(btn.dataset.idx)];
      if (item.type === 'subject') {
        input.value = item.text;
        const sel = document.getElementById('filter-subject');
        if (sel) sel.value = item.text;
      } else if (item.type === 'tutor') {
        input.value = item.text;
      } else {
        input.value = item.text;
      }
      box.hidden = true;
      runSearch();
    });
  });
}

function initHeaderSearch() {
  const input = document.getElementById('header-q');
  const box = document.getElementById('search-suggestions');

  input?.addEventListener('input', () => {
    clearTimeout(suggestTimer);
    const q = input.value.trim();
    if (q.length < 1) {
      if (box) {
        box.hidden = true;
        box.innerHTML = '';
      }
      return;
    }
    suggestTimer = setTimeout(async () => {
      try {
        const items = await fetchSearchSuggestions(q);
        showSuggestions(items);
      } catch {
        /* ignore */
      }
    }, 200);
  });

  input?.addEventListener('focus', () => {
    const q = input.value.trim();
    if (q.length >= 1) {
      fetchSearchSuggestions(q).then(showSuggestions).catch(() => {});
    }
  });

  document.addEventListener('click', (e) => {
    if (!box?.contains(e.target) && e.target !== input) {
      box.hidden = true;
    }
  });

  document.getElementById('header-search')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (box) box.hidden = true;
    runSearch();
  });
}

const DEFAULT_QUICK_LINKS = `
  <a href="#recommended">Рекомендации</a>
  <a href="/cabinet.html#favorites">Избранные</a>
  <a href="/cabinet.html">Личный кабинет</a>
  <a href="/bot.html">Чат-бот</a>
  <a href="/about.html">О проекте</a>
`;

async function loadRecommendations() {
  const section = document.getElementById('recommended');
  const list = document.getElementById('recommended-list');
  const empty = document.getElementById('recommended-empty');
  if (!section || !list) return;

  if (getStoredUser()?.role === 'tutor') {
    section.hidden = true;
    return;
  }

  section.hidden = false;
  list.innerHTML = '<p class="loading">Загрузка рекомендаций...</p>';

  try {
    if (typeof refreshFavoriteIds === 'function') await refreshFavoriteIds();
    const recs = await fetchRecommendations();
    renderTutorList(list, recs, empty);
  } catch {
    list.innerHTML = '';
    if (empty) empty.hidden = false;
  }
}

window.addEventListener('auth-changed', () => {
  loadRecommendations();
  applyHomeForRole();
});

function applyHomeForRole() {
  const user = getStoredUser();
  const heroTitle = document.getElementById('hero-title');
  const heroText = document.getElementById('hero-text');
  const heroHint = document.getElementById('hero-hint');
  const quickLinks = document.getElementById('hero-quick-links');
  if (!heroTitle) return;

  if (user?.role === 'tutor') {
    heroTitle.textContent = 'Добро пожаловать, репетитор';
    if (heroText) {
      heroText.textContent =
        'Управляйте расписанием, принимайте записи учеников и следите за занятиями в личном кабинете.';
    }
    if (heroHint) {
      heroHint.textContent =
        'Откройте кабинет → задайте свободные слоты → ученики смогут записаться на удобное время.';
    }
    if (quickLinks) {
      quickLinks.innerHTML = `
        <a href="/cabinet.html">Мой кабинет</a>
        <a href="/bot.html">Чат-бот</a>
        <a href="/about.html">О проекте</a>
      `;
    }
    document.getElementById('recommended')?.setAttribute('hidden', '');
  } else {
    heroTitle.textContent = 'ПроРепетиторов';
    if (heroText) {
      heroText.textContent =
        'Веб-сервис для планирования занятий, ведения расписания и контроля занятости репетиторов. Удобно — в браузере и через чат-бот.';
    }
    if (heroHint) {
      heroHint.textContent =
        'Найдите репетитора в поиске, запишитесь на удобное время и оставьте отзыв после занятий.';
    }
    if (quickLinks) quickLinks.innerHTML = DEFAULT_QUICK_LINKS;
    document.getElementById('recommended')?.removeAttribute('hidden');
  }

  document.querySelector('.header-search')?.removeAttribute('hidden');
}

document.addEventListener('DOMContentLoaded', async () => {
  initFilters();
  initHeaderSearch();
  if (typeof refreshFavoriteIds === 'function') await refreshFavoriteIds();
  applyHomeForRole();
  loadRecommendations();

  const urlQ = new URLSearchParams(location.search).get('q');
  if (urlQ?.trim()) {
    const input = document.getElementById('header-q');
    if (input) input.value = urlQ.trim();
    runSearch();
  }
});
