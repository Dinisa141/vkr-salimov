function fmtTs(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
}

document.addEventListener('DOMContentLoaded', async () => {
  const denied = document.getElementById('admin-denied');
  const content = document.getElementById('admin-content');

  try {
    const { user } = await apiJson('/api/auth/me');
    if (!user?.is_admin) {
      denied.hidden = false;
      if (!user) setTimeout(() => (location.href = '/'), 2000);
      return;
    }
    content.hidden = false;

    const stats = await apiJson('/api/admin/stats');
    document.getElementById('admin-stats').innerHTML = `
      <article class="stat-card"><span class="stat-num">${stats.users}</span><span class="stat-label">Пользователей</span></article>
      <article class="stat-card"><span class="stat-num">${stats.tutors}</span><span class="stat-label">Репетиторов</span></article>
      <article class="stat-card"><span class="stat-num">${stats.lessons}</span><span class="stat-label">Занятий</span></article>
      <article class="stat-card"><span class="stat-num">${stats.upcomingLessons}</span><span class="stat-label">Предстоящих</span></article>
      <article class="stat-card"><span class="stat-num">${stats.messages}</span><span class="stat-label">Сообщений</span></article>
    `;

    const { users } = await apiJson('/api/admin/users');
    const utb = document.querySelector('#users-table tbody');
    utb.innerHTML = users
      .map(
        (u) => `
      <tr>
        <td>${u.id}</td>
        <td>${escapeHtml(u.email)}</td>
        <td>${escapeHtml(u.name || '—')}</td>
        <td>${u.role}</td>
        <td>${u.is_admin ? 'да' : ''}</td>
        <td>${u.telegram_id || '—'}</td>
      </tr>`
      )
      .join('');

    const { lessons } = await apiJson('/api/admin/lessons');
    const ltb = document.querySelector('#lessons-table tbody');
    ltb.innerHTML = lessons
      .map(
        (l) => `
      <tr>
        <td>${l.id}</td>
        <td>${fmtTs(l.start_ts)}</td>
        <td>${escapeHtml(l.tutor_name || '—')}</td>
        <td>${escapeHtml(l.student_name || '—')}</td>
        <td>${l.status}</td>
      </tr>`
      )
      .join('');
  } catch {
    denied.hidden = false;
    denied.textContent = 'Войдите как администратор (admin@demo.local / demo12345).';
  }
});
