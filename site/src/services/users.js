const { query } = require('../db');
const { hashPassword, verifyPassword } = require('../auth/password');

async function findUserByEmail(email) {
  const res = await query('select * from users where email=$1', [email]);
  return res.rows[0] || null;
}

async function findUserById(id) {
  const res = await query(
    'select id, email, role, name, city, avatar_url, created_at, coalesce(is_admin, false) as is_admin from users where id=$1',
    [id]
  );
  return res.rows[0] || null;
}

async function createUser({ email, password, role, name, city }) {
  const passwordHash = await hashPassword(password);
  const res = await query(
    `
    insert into users (email, password_hash, role, name, city)
    values ($1,$2,$3,$4,$5)
    returning id, email, role, name, city, created_at
  `,
    [email, passwordHash, role, name || null, city || null]
  );
  return res.rows[0];
}

async function authenticate({ email, password }) {
  const user = await findUserByEmail(email);
  if (!user) return null;
  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) return null;
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    city: user.city,
    avatar_url: user.avatar_url || null,
    is_admin: user.is_admin
  };
}

async function updateUserBasics(userId, { name, city, email }) {
  const res = await query(
    `
    update users
    set name = coalesce($2, name),
        city = coalesce($3, city),
        email = coalesce($4, email)
    where id = $1
    returning id, email, role, name, city, avatar_url, created_at, coalesce(is_admin, false) as is_admin
  `,
    [userId, name ?? null, city ?? null, email ?? null]
  );
  return res.rows[0] || null;
}

async function updatePassword(userId, { currentPassword, newPassword }) {
  const emailRow = await query('select email from users where id=$1', [userId]);
  const user = await findUserByEmail(emailRow.rows[0]?.email);
  if (!user) {
    const err = new Error('Пользователь не найден');
    err.status = 404;
    throw err;
  }
  const ok = await verifyPassword(currentPassword, user.password_hash);
  if (!ok) {
    const err = new Error('Неверный текущий пароль');
    err.status = 400;
    throw err;
  }
  if (!newPassword || String(newPassword).length < 6) {
    const err = new Error('Новый пароль — минимум 6 символов');
    err.status = 400;
    throw err;
  }
  const passwordHash = await hashPassword(newPassword);
  await query('update users set password_hash=$2 where id=$1', [userId, passwordHash]);
}

module.exports = {
  findUserByEmail,
  findUserById,
  createUser,
  authenticate,
  updateUserBasics,
  updatePassword
};
