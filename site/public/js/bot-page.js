document.addEventListener('DOMContentLoaded', async () => {
  const linkEl = document.getElementById('bot-open-link');
  const hint = document.getElementById('bot-link-hint');
  try {
    const cfg = await apiJson('/api/config/public');
    if (cfg.botLink && cfg.botLink !== '#') {
      linkEl.href = cfg.botLink;
      hint.textContent = cfg.botUsername ? `@${cfg.botUsername.replace('@', '')}` : '';
    } else {
      linkEl.href = '#';
      linkEl.addEventListener('click', (e) => {
        e.preventDefault();
        showToast('Ссылка на бота будет добавлена позже', 'warn');
      });
      hint.textContent = 'Ссылка на бота появится здесь после настройки.';
    }
  } catch {
    hint.textContent = 'Ссылка на бота будет добавлена позже.';
  }
});
