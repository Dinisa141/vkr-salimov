const fs = require('fs');
const path = require('path');
const { query } = require('../db');

const AVATAR_DIR = path.join(__dirname, '../../public/uploads/avatars');
const MAX_BYTES = 2 * 1024 * 1024;

async function saveUserAvatar(userId, dataUrl) {
  const match = /^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i.exec(String(dataUrl || ''));
  if (!match) {
    const err = new Error('Нужно изображение JPEG, PNG или WebP');
    err.status = 400;
    throw err;
  }

  const ext = match[1].toLowerCase() === 'jpeg' || match[1].toLowerCase() === 'jpg' ? 'jpg' : match[1].toLowerCase();
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length > MAX_BYTES) {
    const err = new Error('Файл слишком большой (макс. 2 МБ)');
    err.status = 400;
    throw err;
  }

  fs.mkdirSync(AVATAR_DIR, { recursive: true });
  const filename = `${userId}.${ext}`;
  const filePath = path.join(AVATAR_DIR, filename);

  for (const old of fs.readdirSync(AVATAR_DIR)) {
    if (old.startsWith(`${userId}.`)) {
      try {
        fs.unlinkSync(path.join(AVATAR_DIR, old));
      } catch {
        /* ignore */
      }
    }
  }

  fs.writeFileSync(filePath, buf);
  const url = `/uploads/avatars/${filename}?v=${Date.now()}`;
  await query('update users set avatar_url=$2 where id=$1', [userId, url.split('?')[0]]);
  return url;
}

module.exports = { saveUserAvatar };
