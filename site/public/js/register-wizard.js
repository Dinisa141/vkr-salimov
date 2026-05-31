const regWizard = {
  data: {
    name: '',
    email: '',
    password: '',
    role: '',
    subjects: [],
    goals: '',
    preferred_format: 'any',
    preferred_city: '',
    full_name: '',
    experience_years: '',
    formats: 'online',
    price: '',
    about: '',
    about_full: ''
  }
};

function showRegStep(stepId) {
  document.querySelectorAll('.reg-step').forEach((el) => {
    el.hidden = el.dataset.step !== stepId;
  });
}

function renderSubjectPicker(containerId, selected = []) {
  const box = document.getElementById(containerId);
  if (!box) return;
  box.innerHTML = window.SUBJECTS_LIST.map(
    (s) => `
    <label class="chip-option">
      <input type="checkbox" value="${s.name}" ${selected.includes(s.name) ? 'checked' : ''}>
      <span class="chip-label"><span class="chip-emoji">${s.emoji}</span> ${s.name}</span>
    </label>
  `
  ).join('');
}

function getSelectedSubjects(containerId) {
  return [...document.querySelectorAll(`#${containerId} input:checked`)].map((i) => i.value);
}

function renderGoalPicker() {
  const box = document.getElementById('goal-picker');
  if (!box) return;
  box.innerHTML = window.GOALS_LIST.map(
    (g) => `
    <label class="chip-option chip-option-radio">
      <input type="radio" name="reg_goal" value="${g.value}">
      <span class="chip-label"><span class="chip-emoji">${g.emoji}</span> ${g.label}</span>
    </label>
  `
  ).join('');
}

function renderFormatPicker(containerId, name = 'reg_format', list = window.FORMAT_LIST) {
  const box = document.getElementById(containerId);
  if (!box) return;
  box.innerHTML = list.map(
    (f) => `
    <label class="chip-option chip-option-radio">
      <input type="radio" name="${name}" value="${f.value}" ${f.value === 'any' ? 'checked' : ''}>
      <span class="chip-label"><span class="chip-emoji">${f.emoji}</span> ${f.label}</span>
    </label>
  `
  )
    .join('');
}

function setupCityAutocomplete(inputId, listId, hiddenId) {
  const input = document.getElementById(inputId);
  const list = document.getElementById(listId);
  const hidden = document.getElementById(hiddenId);
  if (!input || !list) return;

  function renderSuggestions(q) {
    const query = q.trim().toLowerCase();
    if (!query) {
      list.hidden = true;
      list.innerHTML = '';
      return;
    }
    const matches = window.CITIES_RU.filter((c) => c.toLowerCase().includes(query)).slice(0, 8);
    if (!matches.length) {
      list.hidden = true;
      return;
    }
    list.innerHTML = matches
      .map((c) => `<button type="button" class="city-suggestion" data-city="${c}">${c}</button>`)
      .join('');
    list.hidden = false;
    list.querySelectorAll('.city-suggestion').forEach((btn) => {
      btn.addEventListener('click', () => {
        input.value = btn.dataset.city;
        if (hidden) hidden.value = btn.dataset.city;
        list.hidden = true;
      });
    });
  }

  input.addEventListener('input', () => {
    if (hidden) hidden.value = input.value;
    renderSuggestions(input.value);
  });
  input.addEventListener('focus', () => renderSuggestions(input.value));
  document.addEventListener('click', (e) => {
    if (!list.contains(e.target) && e.target !== input) list.hidden = true;
  });
}

function openRegisterWizard() {
  regWizard.data = {
    name: '',
    email: '',
    password: '',
    role: '',
    subjects: [],
    goals: '',
    preferred_format: 'any',
    preferred_city: '',
    full_name: '',
    experience_years: '',
    formats: 'online',
    price: '',
    about: '',
    about_full: ''
  };
  document.getElementById('register-form-step1')?.reset();
  renderSubjectPicker('student-subjects-picker');
  renderSubjectPicker('tutor-subjects-picker');
  renderGoalPicker();
  renderFormatPicker('student-format-picker', 'reg_format', window.FORMAT_LIST);
  renderFormatPicker('tutor-format-picker', 'reg_tutor_format', window.TUTOR_FORMAT_LIST);
  setupCityAutocomplete('student-city-input', 'student-city-list', 'student-city-value');
  setupCityAutocomplete('tutor-city-input', 'tutor-city-list', 'tutor-city-value');
  showRegStep('1');
  openModal('register-modal');
}

async function submitRegistration() {
  const d = regWizard.data;
  const payload = {
    name: d.name,
    email: d.email,
    password: d.password,
    role: d.role,
    preferred_subjects: d.subjects,
    goals: d.goals,
    preferred_format: d.preferred_format,
    preferred_city: d.preferred_city,
    full_name: d.full_name || d.name,
    subjects: d.subjects,
    experience_years: d.experience_years,
    formats: d.formats,
    price: d.price,
    about: d.about,
    about_full: d.about_full,
    city: d.preferred_city || null
  };

  const data = await apiJson('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  setStoredUser(data.user);
  closeModal('register-modal');
  if (typeof updateHeaderAuth === 'function') updateHeaderAuth();
  location.reload();
}

function bindRegisterWizard() {
  document.getElementById('register-form-step1')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const role = fd.get('role');
    if (!role) {
      alert('Выберите роль');
      return;
    }
    regWizard.data.name = fd.get('name')?.trim() || '';
    regWizard.data.email = fd.get('email');
    regWizard.data.password = fd.get('password');
    regWizard.data.role = role;

    if (role === 'student') {
      showRegStep('student-subjects');
    } else if (role === 'tutor') {
      showRegStep('tutor-subjects');
    }
  });

  document.getElementById('student-subjects-next')?.addEventListener('click', () => {
    regWizard.data.subjects = getSelectedSubjects('student-subjects-picker');
    if (!regWizard.data.subjects.length) {
      alert('Выберите хотя бы один предмет');
      return;
    }
    showRegStep('student-goal');
  });

  document.getElementById('student-goal-next')?.addEventListener('click', () => {
    const goal = document.querySelector('input[name="reg_goal"]:checked')?.value;
    const format = document.querySelector('input[name="reg_format"]:checked')?.value || 'any';
    regWizard.data.goals = goal || '';
    regWizard.data.preferred_format = format;
    if (format === 'offline') {
      showRegStep('student-city');
    } else {
      regWizard.data.preferred_city = '';
      submitRegistration().catch((err) => alert(err.message));
    }
  });

  document.getElementById('student-city-submit')?.addEventListener('click', () => {
    regWizard.data.preferred_city =
      document.getElementById('student-city-value')?.value ||
      document.getElementById('student-city-input')?.value ||
      '';
    if (!regWizard.data.preferred_city.trim()) {
      alert('Укажите город');
      return;
    }
    submitRegistration().catch((err) => alert(err.message));
  });

  document.getElementById('tutor-subjects-next')?.addEventListener('click', () => {
    regWizard.data.subjects = getSelectedSubjects('tutor-subjects-picker');
    if (!regWizard.data.subjects.length) {
      alert('Выберите хотя бы один предмет');
      return;
    }
    showRegStep('tutor-profile');
  });

  document.getElementById('tutor-profile-next')?.addEventListener('click', () => {
    regWizard.data.full_name = document.getElementById('tutor-full-name')?.value?.trim() || regWizard.data.name;
    regWizard.data.experience_years = document.getElementById('tutor-experience')?.value || 0;
    regWizard.data.formats = document.querySelector('input[name="reg_tutor_format"]:checked')?.value || 'online';
    regWizard.data.price = document.getElementById('tutor-price')?.value || 1000;
    regWizard.data.about = document.getElementById('tutor-about')?.value || '';
    regWizard.data.about_full = document.getElementById('tutor-about-full')?.value || '';

    if (regWizard.data.formats === 'offline' || regWizard.data.formats === 'both') {
      showRegStep('tutor-city');
    } else {
      regWizard.data.preferred_city = '';
      submitRegistration().catch((err) => alert(err.message));
    }
  });

  document.getElementById('tutor-city-submit')?.addEventListener('click', () => {
    regWizard.data.preferred_city =
      document.getElementById('tutor-city-value')?.value ||
      document.getElementById('tutor-city-input')?.value ||
      '';
    if (!regWizard.data.preferred_city.trim()) {
      alert('Укажите город');
      return;
    }
    submitRegistration().catch((err) => alert(err.message));
  });

  document.querySelectorAll('[data-reg-back]').forEach((btn) => {
    btn.addEventListener('click', () => showRegStep(btn.dataset.regBack));
  });
}
