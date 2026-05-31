/** Генерирует массив из 50 репетиторов для сидинга */

const SUBJECTS = [
  'Математика',
  'Русский язык',
  'Английский язык',
  'Программирование',
  'Химия',
  'Биология',
  'Физика',
  'Рисование',
  'Литература',
  'Обществознание'
];

const CITIES = [
  'Москва',
  'Санкт-Петербург',
  'Казань',
  'Новосибирск',
  'Екатеринбург',
  'Нижний Новгород',
  'Краснодар',
  'Самара',
  'Ростов-на-Дону',
  'Уфа',
  'Воронеж',
  'Пермь',
  'Волгоград',
  'Красноярск',
  'Тюмень',
  'Сочи',
  'Томск',
  'Омск',
  'Челябинск',
  'Калининград'
];

const FEMALE_FIRST = [
  'Мария',
  'Елена',
  'Ольга',
  'Анна',
  'Екатерина',
  'Наталья',
  'Ирина',
  'Татьяна',
  'Светлана',
  'Юлия',
  'Виктория',
  'Полина',
  'Дарья',
  'Алина'
];

const MALE_FIRST = [
  'Андрей',
  'Дмитрий',
  'Сергей',
  'Алексей',
  'Иван',
  'Михаил',
  'Никита',
  'Павел',
  'Роман',
  'Кирилл',
  'Максим',
  'Артём',
  'Егор',
  'Владимир'
];

const LAST_F = [
  'Иванова',
  'Петрова',
  'Смирнова',
  'Козлова',
  'Новикова',
  'Морозова',
  'Волкова',
  'Соколова',
  'Лебедева',
  'Кузнецова'
];

const LAST_M = [
  'Иванов',
  'Петров',
  'Смирнов',
  'Козлов',
  'Новиков',
  'Морозов',
  'Волков',
  'Соколов',
  'Лебедев',
  'Кузнецов'
];

const PATRONYMIC_F = [
  'Петровна',
  'Сергеевна',
  'Андреевна',
  'Дмитриевна',
  'Александровна',
  'Игоревна',
  'Николаевна'
];

const PATRONYMIC_M = [
  'Петрович',
  'Сергеевич',
  'Андреевич',
  'Дмитриевич',
  'Александрович',
  'Игоревич',
  'Николаевич'
];

const REVIEW_TEXTS = [
  'Отличный преподаватель, всё понятно объясняет.',
  'Занятия проходят интересно, прогресс заметен.',
  'Рекомендую — готовились к экзамену, результат хороший.',
  'Внимательный подход, удобное расписание.',
  'Сыну/дочери нравится, стало легче с предметом.',
  'Профессионал, материал подаётся структурированно.',
  'Гибкий график, всегда на связи.',
  'Подготовка к ЕГЭ прошла успешно.'
];

const ABOUT_SHORT = {
  'Математика': 'Алгебра, геометрия, подготовка к ОГЭ и ЕГЭ.',
  'Русский язык': 'Грамотность, сочинения, тестовая часть ЕГЭ.',
  'Английский язык': 'Разговорный английский, IELTS, школьная программа.',
  'Программирование': 'Python, основы алгоритмов, подготовка к ОГЭ/ЕГЭ.',
  'Химия': 'Органика, неорганика, задачи для экзаменов.',
  'Биология': 'Анатомия, генетика, подготовка к контрольным и ЕГЭ.',
  'Физика': 'Механика, электричество, разбор задач.',
  'Рисование': 'Академический рисунок, подготовка в художественные вузы.',
  'Литература': 'Анализ произведений, сочинения, устный экзамен.',
  'Обществознание': 'Подготовка к ЕГЭ, обществознание с нуля.'
};

const REVIEW_AUTHORS = [
  'Алексей',
  'Елена',
  'Дмитрий',
  'Ольга',
  'Кирилл',
  'Анна',
  'Максим',
  'Ирина',
  'Никита',
  'Светлана'
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickN(arr, n) {
  const copy = [...arr];
  const out = [];
  while (out.length < n && copy.length) {
    const i = Math.floor(Math.random() * copy.length);
    out.push(copy.splice(i, 1)[0]);
  }
  return out;
}

function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function buildAvailability() {
  const availability = {};
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const days = 21;
  for (let d = 0; d < days; d++) {
    const date = new Date(start);
    date.setDate(start.getDate() + d);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const count = randomInt(2, 5);
    const hours = pickN(
      Array.from({ length: 24 }, (_, i) => i),
      count
    ).sort((a, b) => a - b);
    availability[key] = hours;
  }
  return availability;
}

function buildReviews() {
  const n = randomInt(1, 3);
  return Array.from({ length: n }, () => ({
    author: pick(REVIEW_AUTHORS),
    rating: randomInt(4, 5),
    text: pick(REVIEW_TEXTS)
  }));
}

function generateTutors(count = 50) {
  const tutors = [];
  for (let id = 1; id <= count; id++) {
    const female = Math.random() > 0.45;
    const first = pick(female ? FEMALE_FIRST : MALE_FIRST);
    const last = pick(female ? LAST_F : LAST_M);
    const pat = pick(female ? PATRONYMIC_F : PATRONYMIC_M);
    const name = `${last} ${first} ${pat}`;

    const subject = pick(SUBJECTS);
    const formatRoll = Math.random();
    let format = 'online';
    let city = null;
    if (formatRoll > 0.55 && formatRoll <= 0.8) {
      format = 'offline';
      city = pick(CITIES);
    } else if (formatRoll > 0.8) {
      format = 'both';
      city = pick(CITIES);
    }

    const experience = randomInt(1, 15);
    const price = randomInt(8, 35) * 100;
    const rating = Math.round((3.8 + Math.random() * 1.2) * 10) / 10;

    const about = ABOUT_SHORT[subject] || 'Индивидуальные занятия.';
    const aboutFull = `Преподаю ${subject.toLowerCase()} ${experience} ${
      experience === 1 ? 'год' : experience < 5 ? 'года' : 'лет'
    }. ${about} Работаю с учениками разного уровня: от школьной программы до подготовки к экзаменам. На занятиях — практика, разбор ошибок и понятные объяснения.`;

    tutors.push({
      id,
      name,
      subject,
      subjects:
        Math.random() > 0.7
          ? pickN(
              SUBJECTS.filter((s) => s !== subject),
              1
            ).concat([subject])
          : [subject],
      experience,
      format,
      city,
      price,
      rating: Math.min(rating, 5),
      about,
      aboutFull,
      reviews: buildReviews(),
      availability: buildAvailability()
    });
  }
  return tutors;
}

module.exports = { generateTutors, SUBJECTS, CITIES };
