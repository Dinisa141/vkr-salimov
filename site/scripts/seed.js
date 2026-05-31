const path = require('path');
require('dotenv').config();

const bcrypt = require('bcryptjs');
const { getPool } = require('../src/db');
const { generateTutors } = require('./generate-tutors');

const TUTOR_COUNT = Number(process.env.SEED_TUTORS) || 50;

function toFormats(format) {
  if (format === 'both') return 'both';
  if (format === 'offline') return 'offline';
  return 'online';
}

async function upsertTutor(pool, t) {
  const email = `tutor${t.id}@demo.local`;
  const passwordHash = await bcrypt.hash('demo12345', 10);

  const userRes = await pool.query(
    `
    insert into users (email, password_hash, role, name, city)
    values ($1,$2,'tutor',$3,$4)
    on conflict (email) do update
      set name=excluded.name, city=excluded.city
    returning id
  `,
    [email, passwordHash, t.name, t.city]
  );
  const userId = userRes.rows[0].id;

  await pool.query(
    `
    insert into tutor_profiles
      (user_id, full_name, experience_years, formats, about, about_full, price, rating, city)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
    on conflict (user_id) do update
      set full_name=excluded.full_name,
          experience_years=excluded.experience_years,
          formats=excluded.formats,
          about=excluded.about,
          about_full=excluded.about_full,
          price=excluded.price,
          rating=excluded.rating,
          city=excluded.city
  `,
    [
      userId,
      t.name,
      t.experience,
      toFormats(t.format),
      t.about,
      t.aboutFull,
      t.price,
      t.rating,
      t.city
    ]
  );

  const subjects = t.subjects || [t.subject];
  await pool.query('delete from tutor_subjects where tutor_user_id=$1', [userId]);
  for (const s of subjects) {
    await pool.query(
      'insert into tutor_subjects (tutor_user_id, subject) values ($1,$2) on conflict do nothing',
      [userId, s]
    );
  }

  await pool.query('delete from reviews where tutor_user_id=$1', [userId]);
  for (const r of t.reviews || []) {
    await pool.query(
      'insert into reviews (tutor_user_id, author_name, rating, text) values ($1,$2,$3,$4)',
      [userId, r.author, r.rating, r.text]
    );
  }

  await pool.query('delete from availability_slots where tutor_user_id=$1', [userId]);
  const { localSlotStart } = require('../src/utils/slotTime');
  const availability = t.availability || {};
  for (const [day, hours] of Object.entries(availability)) {
    for (const h of hours) {
      const start = localSlotStart(day, h);
      const end = new Date(start);
      end.setHours(end.getHours() + 1);
      await pool.query(
        `
        insert into availability_slots (tutor_user_id, start_ts, end_ts, status)
        values ($1,$2,$3,'free')
        on conflict (tutor_user_id, start_ts) do nothing
      `,
        [userId, start.toISOString(), end.toISOString()]
      );
    }
  }
}
async function seedDemoUsers(pool, passwordHash) {
  const studentRes = await pool.query(
    `
    insert into users (email, password_hash, role, name, city)
    values ('student@demo.local',$1,'student','Алексей Учеников','Москва')
    on conflict (email) do update
      set name=excluded.name, city=excluded.city, password_hash=excluded.password_hash
    returning id
  `,
    [passwordHash]
  );
  const studentId = studentRes.rows[0].id;
  await pool.query(
    `
    insert into student_profiles (user_id, goals, preferred_format, preferred_city, preferred_subjects)
    values ($1,'exams_ege','online','Москва',ARRAY['Математика','Физика'])
    on conflict (user_id) do update
      set goals=excluded.goals,
          preferred_format=excluded.preferred_format,
          preferred_city=excluded.preferred_city,
          preferred_subjects=excluded.preferred_subjects
  `,
    [studentId]
  );

}

async function seedAdmin(pool, passwordHash) {
  await pool.query(
    `
    insert into users (email, password_hash, role, name, is_admin)
    values ('admin@demo.local',$1,'tutor','Администратор системы',true)
    on conflict (email) do update
      set name=excluded.name, password_hash=excluded.password_hash, is_admin=true
  `,
    [passwordHash]
  );
}

async function main() {
  const pool = getPool();
  const tutors = generateTutors(TUTOR_COUNT);

  console.log(`Seeding ${tutors.length} tutors...`);
  const demoPasswordHash = await bcrypt.hash('demo12345', 10);

  await pool.query('begin');
  try {
    for (const t of tutors) {
      await upsertTutor(pool, t);
    }
    await seedDemoUsers(pool, demoPasswordHash);
    await seedAdmin(pool, demoPasswordHash);
    await pool.query('commit');
  } catch (e) {
    await pool.query('rollback');
    throw e;
  }

  const countRes = await pool.query('select count(*)::int as c from tutor_profiles');
  console.log('Demo logins (password demo12345 for all):');
  console.log('  student@demo.local — ученик');
  console.log('  admin@demo.local — администратор (панель /admin.html)');
  console.log('  tutor1@demo.local … tutor' + TUTOR_COUNT + '@demo.local — репетиторы');
  console.log('Password: demo12345');
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
