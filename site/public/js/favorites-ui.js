/** Избранные репетиторы — общая логика для карточек */
let favoriteIds = new Set();

async function refreshFavoriteIds() {
  const user = getStoredUser();
  if (!user) {
    favoriteIds = new Set();
    return favoriteIds;
  }
  try {
    const { ids } = await apiJson('/api/favorites/ids');
    favoriteIds = new Set((ids || []).map(Number));
  } catch {
    favoriteIds = new Set();
  }
  return favoriteIds;
}

function isFavoriteTutor(tutorId) {
  return favoriteIds.has(Number(tutorId));
}

async function toggleFavorite(tutorId) {
  const user = getStoredUser();
  if (!user) {
    showToast('Войдите, чтобы добавить в избранное', 'warn');
    openModal('login-modal');
    return false;
  }
  const id = Number(tutorId);
  if (isFavoriteTutor(id)) {
    await apiJson(`/api/favorites/${id}`, { method: 'DELETE' });
    favoriteIds.delete(id);
    showToast('Удалено из избранного', 'success');
    return false;
  }
  await apiJson(`/api/favorites/${id}`, { method: 'POST' });
  favoriteIds.add(id);
  showToast('Добавлено в избранное', 'success');
  return true;
}

function favoriteBtnHtml(tutorId, compact = false) {
  const on = isFavoriteTutor(tutorId);
  const cls = compact ? 'fav-btn fav-btn-sm' : 'fav-btn';
  return `<button type="button" class="${cls}${on ? ' active' : ''}" data-fav="${tutorId}" title="${on ? 'Убрать из избранного' : 'В избранное'}">${on ? '★' : '☆'}</button>`;
}

function bindFavoriteButtons(root = document) {
  root.querySelectorAll('[data-fav]').forEach((btn) => {
    if (btn.dataset.bound) return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const id = btn.dataset.fav;
      const nowOn = await toggleFavorite(id);
      btn.classList.toggle('active', nowOn);
      btn.textContent = nowOn ? '★' : '☆';
      window.dispatchEvent(new CustomEvent('favorites-changed'));
    });
  });
}

window.refreshFavoriteIds = refreshFavoriteIds;
window.bindFavoriteButtons = bindFavoriteButtons;
window.favoriteBtnHtml = favoriteBtnHtml;
window.isFavoriteTutor = isFavoriteTutor;
window.toggleFavorite = toggleFavorite;
