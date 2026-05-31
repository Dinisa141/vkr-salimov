function avatarUrl(name, avatarPath, size = 160) {
  if (avatarPath) {
    const v = avatarPath.includes('?') ? '' : `?v=${Date.now()}`;
    return avatarPath + v;
  }
  const encoded = encodeURIComponent(name || 'User');
  return `https://ui-avatars.com/api/?name=${encoded}&size=${size}&background=2563eb&color=fff&bold=true`;
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Файл не выбран'));
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      return reject(new Error('Поддерживаются JPEG, PNG и WebP'));
    }
    if (file.size > 2 * 1024 * 1024) {
      return reject(new Error('Максимальный размер — 2 МБ'));
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(file);
  });
}

async function uploadProfileAvatar(file) {
  const image = await readImageFile(file);
  const data = await apiJson('/api/auth/profile/avatar', {
    method: 'POST',
    body: JSON.stringify({ image })
  });
  if (data.user) setStoredUser(data.user);
  return data;
}
