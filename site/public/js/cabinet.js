const ROLE_LABELS = { student: 'Ученик', tutor: 'Репетитор' };
const GOAL_LABELS = {
  for_self: 'Для себя',
  exams_ege: 'ЕГЭ',
  exams_oge: 'ОГЭ',
  school: 'Школьная программа'
};
const FORMAT_LABELS = { any: 'Любой', online: 'Онлайн', offline: 'Оффлайн', both: 'Онлайн и оффлайн' };

const CABINET_COPY = {
  student: {
    title: 'Личный кабинет',
    subtitle: 'Ваши занятия, избранное и сообщения',
    lessonsTitle: 'Ближайшие занятия',
    lessonsDesc: 'Предстоящие записи к репетиторам. Отмена — с подтверждением.',
    lessonsEmpty: 'Нет предстоящих занятий. Найдите репетитора на главной.',
    archiveDesc: 'Прошедшие и отменённые занятия.',
    messagesEmpty: 'Нет диалогов. Запишитесь на занятие — появится собеседник.',
    messagesHint: 'Переписка с репетиторами после записи на занятие.',
    botDesc:
      'Привяжите аккаунт — расписание, поиск и <strong>напоминание за 30 минут</strong> до урока.',
    showFavorites: true
  },
  tutor: {
    title: 'Кабинет репетитора',
    subtitle: 'Расписание, ученики и ваш профиль',
    lessonsTitle: 'Ближайшие уроки',
    lessonsDesc: 'Записи учеников на ваши слоты. Отмена освобождает время в расписании.',
    lessonsEmpty: 'Пока нет записей. Откройте свободные слоты в расписании ниже.',
    archiveDesc: 'История проведённых и отменённых уроков с учениками.',
    messagesEmpty: 'Нет диалогов. Когда ученик запишется — можно написать ему здесь.',
    messagesHint: 'Переписка с учениками, которые записались к вам.',
    botDesc:
      'Привяжите аккаунт — просмотр занятий и <strong>напоминания за 30 минут</strong> перед уроком с учеником.',
    showFavorites: false
  }
};

let currentProfile = null;
let activePartnerId = null;

function lessonTitle(l, role) {
  if (role === 'tutor') {
    return l.student_name || 'Ученик';
  }
  return l.tutor_name || 'Репетитор';
}

function lessonCardHtml(l, role, { allowCancel = true } = {}) {
  const start = new Date(l.start_ts);
  const end = new Date(l.end_ts);
  const when =
    start.toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }) +
    ' — ' +
    end.toLocaleTimeString('ru-RU', { timeStyle: 'short' });
  const cancelled = l.status === 'cancelled';
  const partnerId = role === 'tutor' ? l.student_user_id : l.tutor_user_id;
  const partnerLabel = role === 'tutor' ? 'Написать ученику' : 'Написать';

  return `
    <article class="review-card lesson-card${cancelled ? ' lesson-cancelled' : ''}">
      <div class="review-head">
        <strong>${escapeHtml(lessonTitle(l, role))}</strong>
        <span class="muted">${when}</span>
      </div>
      <p class="muted">Статус: ${cancelled ? 'отменено' : 'запланировано'}</p>
      <div class="lesson-actions">
        ${
          allowCancel && !cancelled
            ? `<button class="btn btn-sm" data-cancel="${l.id}">Отменить</button>`
            : ''
        }
        ${
          partnerId
            ? `<button class="btn btn-sm btn-text" data-msg="${partnerId}">${partnerLabel}</button>`
            : ''
        }
      </div>
    </article>
  `;
}

function bindLessonActions(container, reloadFn) {
  container.querySelectorAll('[data-cancel]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmAction({
        title: 'Отменить занятие?',
        message: '<p class="muted">Слот снова станет свободным.</p>',
        confirmText: 'Отменить',
        cancelText: 'Назад'
      });
      if (!ok) return;
      await apiJson(`/api/lessons/${btn.dataset.cancel}/cancel`, { method: 'POST' });
      showToast('Занятие отменено', 'success');
      reloadFn();
    });
  });
  container.querySelectorAll('[data-msg]').forEach((btn) => {
    btn.addEventListener('click', () => openMessagesTab(Number(btn.dataset.msg)));
  });
}

function profileRow(label, value) {
  if (value === null || value === undefined || value === '') return '';
  return `<p class="profile-row"><strong>${label}</strong><span>${escapeHtml(String(value))}</span></p>`;
}

function applyCabinetRole(profile) {
  const role = profile.user.role === 'tutor' ? 'tutor' : 'student';
  const copy = CABINET_COPY[role];
  document.body.classList.toggle('cabinet-tutor', role === 'tutor');
  document.body.classList.toggle('cabinet-student', role === 'student');
  document.title = `${copy.title} — ПроРепетиторов`;

  const set = (id, text, html = false) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (html) el.innerHTML = text;
    else el.textContent = text;
  };

  set('cabinet-title', copy.title);
  set('cabinet-subtitle', copy.subtitle);
  set('lessons-title', copy.lessonsTitle);
  set('lessons-desc', copy.lessonsDesc);
  set('archive-desc', copy.archiveDesc);
  set('messages-hint', copy.messagesHint);
  set('bot-desc', copy.botDesc, true);

  const favTab = document.querySelector('[data-tab="favorites"]');
  const favPanel = document.querySelector('[data-panel="favorites"]');
  if (favTab) favTab.hidden = !copy.showFavorites;
  if (favPanel && !copy.showFavorites) favPanel.hidden = true;

  document.getElementById('tutor-section').hidden = role !== 'tutor';
  document.getElementById('student-lessons-section')?.classList.toggle('hidden', false);
}

function bindAvatarUpload(user) {
  const input = document.getElementById('avatar-input');
  if (!input || input.dataset.bound) return;
  input.dataset.bound = '1';
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = await uploadProfileAvatar(file);
      const img = document.getElementById('profile-avatar');
      if (img) img.src = avatarUrl(user.name, data.avatarUrl, 240);
      if (typeof updateHeaderAuth === 'function') updateHeaderAuth();
      showToast('Фото обновлено', 'success');
    } catch (err) {
      showToast(err.message || 'Не удалось загрузить фото', 'error');
    } finally {
      input.value = '';
    }
  });
}

function renderProfileCard(profile) {
  const box = document.getElementById('profile-card');
  const u = profile.user;
  const isTutor = u.role === 'tutor';
  const photoSrc = avatarUrl(u.name, u.avatar_url, 240);

  let html = `
    <div class="profile-top">
      <div class="profile-avatar-block">
        <img id="profile-avatar" class="profile-avatar" src="${photoSrc}" alt="${escapeHtml(u.name || '')}" width="120" height="120">
        <label class="avatar-upload-btn">
          <input type="file" id="avatar-input" accept="image/jpeg,image/png,image/webp" hidden>
          Загрузить фото
        </label>
        <p class="muted avatar-hint">JPEG, PNG или WebP · до 2 МБ</p>
      </div>
      <div class="profile-main">
        <div class="profile-head">
          <h2>${escapeHtml(u.name || 'Пользователь')}</h2>
          <span class="profile-role profile-role-${u.role}">${ROLE_LABELS[u.role] || u.role}</span>
        </div>
        ${profileRow('Email', u.email)}
        ${profileRow('Город', u.city)}
        <p class="profile-actions">
          <button type="button" class="btn btn-sm" id="profile-edit-btn">Редактировать профиль</button>
        </p>
      </div>
    </div>
  `;

  if (profile.student) {
    const s = profile.student;
    html += `<hr class="profile-divider"><h3>Настройки обучения</h3>
      ${profileRow('Предметы', (s.preferred_subjects || []).join(', ') || '—')}
      ${profileRow('Цель', GOAL_LABELS[s.goals] || s.goals || '—')}
      ${profileRow('Формат', FORMAT_LABELS[s.preferred_format] || s.preferred_format)}`;
  }

  if (profile.tutor) {
    const t = profile.tutor;
    html += `<hr class="profile-divider"><h3>${isTutor ? 'Ваш профиль для учеников' : 'Профиль репетитора'}</h3>
      ${profileRow('ФИО', t.full_name)}
      ${profileRow('Предметы', (t.subjects || []).join(', '))}
      ${profileRow('Цена', Number(t.price).toLocaleString('ru-RU') + ' ₽ / урок')}`;
    if (isTutor) {
      html += `<p><a href="/tutor.html?id=${u.id}" class="btn btn-sm btn-outline">Как видят ученики</a></p>`;
    }
  }

  box.innerHTML = html;
  document.getElementById('profile-edit-btn')?.addEventListener('click', () => openProfileEdit(profile));
  bindAvatarUpload(u);
}

function buildProfileEditFields(profile) {
  const u = profile.user;
  let html = `
    <label class="field"><span>Имя</span><input type="text" name="name" value="${escapeHtml(u.name || '')}"></label>
    <label class="field"><span>Email</span><input type="email" name="email" value="${escapeHtml(u.email || '')}" required></label>
    <label class="field"><span>Город</span><input type="text" name="city" value="${escapeHtml(u.city || '')}"></label>`;
  if (profile.student) {
    const s = profile.student;
    const selected = new Set(s.preferred_subjects || []);
    html += `<label class="field"><span>Цель</span><select name="goals">
      ${(window.GOALS_LIST || []).map((g) => `<option value="${g.value}" ${s.goals === g.value ? 'selected' : ''}>${g.label}</option>`).join('')}
    </select></label>`;
    html += `<div class="filters-row filters-format"><span class="field-label">Предметы</span>
      ${(window.SUBJECTS_LIST || []).map((sub) => `<label class="radio-pill"><input type="checkbox" name="preferred_subjects" value="${escapeHtml(sub.name)}" ${selected.has(sub.name) ? 'checked' : ''}><span>${sub.name}</span></label>`).join('')}
    </div>`;
  }
  if (profile.tutor) {
    const t = profile.tutor;
    html += `<label class="field"><span>ФИО</span><input type="text" name="full_name" value="${escapeHtml(t.full_name || '')}"></label>
      <label class="field"><span>Цена</span><input type="number" name="price" value="${t.price || 1000}"></label>`;
  }
  return html;
}

function openProfileEdit(profile) {
  document.getElementById('profile-edit-fields').innerHTML = buildProfileEditFields(profile);
  document.getElementById('profile-edit-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeProfileEdit() {
  document.getElementById('profile-edit-modal').classList.remove('open');
  document.body.style.overflow = '';
}

async function loadProfile() {
  const { profile } = await apiJson('/api/auth/profile');
  currentProfile = profile;
  setStoredUser(profile.user);
  if (typeof updateHeaderAuth === 'function') updateHeaderAuth();
  applyCabinetRole(profile);
  if (profile.user.is_admin) document.getElementById('admin-link').hidden = false;
  renderProfileCard(profile);
  return profile;
}

async function loadLessons() {
  const out = document.getElementById('lessons-list');
  const role = currentProfile?.user?.role || 'student';
  const copy = CABINET_COPY[role === 'tutor' ? 'tutor' : 'student'];
  out.innerHTML = '<p class="muted">Загрузка...</p>';
  try {
    const { lessons } = await apiJson('/api/lessons/mine?scope=upcoming');
    const upcoming = lessons.filter((l) => l.status !== 'cancelled');
    if (!upcoming.length) {
      out.innerHTML = `<p class="muted">${copy.lessonsEmpty}</p>`;
      return;
    }
    out.innerHTML = upcoming.map((l) => lessonCardHtml(l, role)).join('');
    bindLessonActions(out, loadLessons);
  } catch {
    out.innerHTML = '<p class="muted">Не удалось загрузить.</p>';
  }
}

async function loadArchive() {
  const out = document.getElementById('archive-list');
  const role = currentProfile?.user?.role || 'student';
  out.innerHTML = '<p class="muted">Загрузка...</p>';
  try {
    const { lessons } = await apiJson('/api/lessons/mine?scope=archive');
    if (!lessons.length) {
      out.innerHTML = '<p class="muted">Архив пуст.</p>';
      return;
    }
    out.innerHTML = lessons.map((l) => lessonCardHtml(l, role, { allowCancel: false })).join('');
    bindLessonActions(out, loadArchive);
  } catch {
    out.innerHTML = '<p class="muted">Ошибка загрузки.</p>';
  }
}

async function loadCabinetFavorites() {
  const list = document.getElementById('favorites-list');
  const empty = document.getElementById('favorites-empty');
  list.innerHTML = '';
  try {
    await refreshFavoriteIds();
    const { tutors } = await apiJson('/api/favorites');
    if (!tutors.length) {
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    tutors.forEach((t) => {
      const card = document.createElement('article');
      card.className = 'tutor-card tutor-card-compact';
      card.innerHTML = `
        <img class="tutor-photo tutor-photo-sm" src="${avatarUrl(t.name, t.avatar_url, 80)}" alt="" width="64" height="64">
        <div class="tutor-info">
          <div class="tutor-name-row"><h3>${escapeHtml(t.name)}</h3>${favoriteBtnHtml(t.id, true)}</div>
          <p class="muted">${escapeHtml(t.subject || '')} · ${Number(t.price).toLocaleString('ru-RU')} ₽</p>
          <a href="/tutor.html?id=${t.id}" class="btn btn-sm">Открыть</a>
        </div>`;
      bindFavoriteButtons(card);
      list.appendChild(card);
    });
  } catch {
    list.innerHTML = '<p class="muted">Ошибка.</p>';
  }
}

async function loadUnreadBadge() {
  try {
    const { count } = await apiJson('/api/messages/unread-count');
    const badge = document.getElementById('msg-badge');
    if (count > 0) {
      badge.textContent = count;
      badge.hidden = false;
    } else badge.hidden = true;
  } catch {
    /* ignore */
  }
}

async function loadConversations() {
  const box = document.getElementById('conversations-list');
  const role = currentProfile?.user?.role === 'tutor' ? 'tutor' : 'student';
  const copy = CABINET_COPY[role];
  try {
    const { conversations } = await apiJson('/api/messages/conversations');
    if (!conversations.length) {
      box.innerHTML = `<p class="muted">${copy.messagesEmpty}</p>`;
      return;
    }
    box.innerHTML = conversations
      .map(
        (c) => `
      <button type="button" class="conv-item${activePartnerId === c.id ? ' active' : ''}" data-partner="${c.id}">
        <strong>${escapeHtml(c.name)}</strong>
        ${c.unread ? `<span class="conv-unread">${c.unread}</span>` : ''}
        ${c.last_body ? `<span class="muted conv-preview">${escapeHtml(c.last_body.slice(0, 40))}</span>` : ''}
      </button>`
      )
      .join('');
    box.querySelectorAll('[data-partner]').forEach((btn) => {
      btn.addEventListener('click', () => openThread(Number(btn.dataset.partner)));
    });
  } catch {
    box.innerHTML = '<p class="muted">Ошибка загрузки.</p>';
  }
}

async function openThread(partnerId) {
  activePartnerId = partnerId;
  document.getElementById('msg-to-id').value = partnerId;
  document.querySelector('.messages-placeholder').hidden = true;
  document.getElementById('thread-messages').hidden = false;
  document.getElementById('message-form').hidden = false;
  await loadConversations();
  const thread = document.getElementById('thread-messages');
  thread.innerHTML = '<p class="muted">Загрузка...</p>';
  try {
    const { messages } = await apiJson(`/api/messages/with/${partnerId}`);
    thread.innerHTML = messages
      .map((m) => {
        const mine = m.from_user_id === currentProfile.user.id;
        return `<div class="msg-bubble${mine ? ' mine' : ''}">${escapeHtml(m.body)}<span class="msg-time">${new Date(m.created_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</span></div>`;
      })
      .join('');
    thread.scrollTop = thread.scrollHeight;
    loadUnreadBadge();
  } catch (e) {
    thread.innerHTML = `<p class="muted">${escapeHtml(e.message)}</p>`;
  }
}

function openMessagesTab(partnerId) {
  switchTab('messages');
  if (partnerId) openThread(partnerId);
}

function switchTab(name) {
  if (name === 'favorites' && currentProfile?.user?.role === 'tutor') {
    name = 'overview';
  }
  document.querySelectorAll('.cabinet-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.tab === name);
  });
  document.querySelectorAll('.tab-panel').forEach((p) => {
    const on = p.dataset.panel === name;
    p.hidden = !on;
    p.classList.toggle('active', on);
  });
  if (name !== 'overview') {
    history.replaceState(null, '', `#${name}`);
  }
  if (name === 'archive') loadArchive();
  if (name === 'favorites') loadCabinetFavorites();
  if (name === 'messages') loadConversations();
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const profile = await loadProfile();
    await loadLessons();
    await loadUnreadBadge();
    if (profile.user.role === 'tutor') initTutorSchedule();

    const hash = (location.hash || '').replace('#', '');
    if (hash === 'favorites' && profile.user.role === 'tutor') {
      switchTab('overview');
    } else if (hash === 'favorites' || hash === 'messages' || hash === 'archive') {
      switchTab(hash);
    }
  } catch (err) {
    setStoredUser(null);
    if (typeof updateHeaderAuth === 'function') updateHeaderAuth();
    showToast('Войдите, чтобы открыть личный кабинет', 'warn');
    setTimeout(() => {
      location.href = '/?login=1';
    }, 800);
    return;
  }

  document.querySelectorAll('.cabinet-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('logout-btn')?.addEventListener('click', async () => {
    await apiJson('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setStoredUser(null);
    location.href = '/';
  });

  let lastToken = '';
  document.getElementById('token-btn')?.addEventListener('click', async () => {
    try {
      const { token } = await apiJson('/api/auth/token', { method: 'POST' });
      lastToken = token;
      document.getElementById('token-value').textContent = token;
      document.getElementById('token-out').hidden = false;
      document.getElementById('token-copy-btn').hidden = false;
      showToast('Токен готов', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
  document.getElementById('token-copy-btn')?.addEventListener('click', async () => {
    if (lastToken) await navigator.clipboard.writeText(lastToken);
    showToast('Скопировано', 'success');
  });

  document.getElementById('profile-edit-close')?.addEventListener('click', closeProfileEdit);
  document.getElementById('profile-edit-cancel')?.addEventListener('click', closeProfileEdit);
  document.getElementById('profile-edit-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = { name: fd.get('name'), email: fd.get('email'), city: fd.get('city') || null };
    if (fd.get('currentPassword')) {
      payload.currentPassword = fd.get('currentPassword');
      payload.newPassword = fd.get('newPassword');
    }
    if (currentProfile?.user?.role === 'student') {
      payload.goals = fd.get('goals');
      payload.preferred_subjects = fd.getAll('preferred_subjects');
    }
    if (currentProfile?.user?.role === 'tutor') {
      payload.full_name = fd.get('full_name');
      payload.price = fd.get('price');
    }
    try {
      const { profile } = await apiJson('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) });
      currentProfile = profile;
      setStoredUser(profile.user);
      renderProfileCard(profile);
      closeProfileEdit();
      showToast('Сохранено', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('message-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await apiJson('/api/messages', {
      method: 'POST',
      body: JSON.stringify({ toUserId: fd.get('toUserId'), body: fd.get('body') })
    });
    e.target.querySelector('textarea').value = '';
    openThread(Number(fd.get('toUserId')));
  });
});
