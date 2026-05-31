function updateHeaderAuth() {
  const user = getStoredUser();
  const guest = document.getElementById('auth-guest');
  const authed = document.getElementById('auth-user');
  const profileBtn = document.getElementById('profile-btn');

  document.body.classList.toggle('user-tutor', user?.role === 'tutor');
  document.body.classList.toggle('user-student', user?.role === 'student');

  if (user) {
    guest?.setAttribute('hidden', '');
    authed?.removeAttribute('hidden');
    if (profileBtn) {
      const label =
        user.role === 'tutor' ? user.name || 'Кабинет репетитора' : user.name || 'Профиль';
      profileBtn.textContent = label;
      profileBtn.title = user.role === 'tutor' ? 'Кабинет репетитора' : user.email;
      profileBtn.classList.add('logged-in');
      if (user.role === 'tutor') profileBtn.classList.add('profile-btn-tutor');
      else profileBtn.classList.remove('profile-btn-tutor');
    }
  } else {
    authed?.setAttribute('hidden', '');
    guest?.removeAttribute('hidden');
    profileBtn?.classList.remove('logged-in', 'profile-btn-tutor');
  }
}

function openModal(id) {
  document.getElementById(id)?.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
  document.body.style.overflow = '';
}

function bindModals() {
  document.querySelectorAll('[data-modal]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      openModal(el.dataset.modal);
    });
  });

  document.getElementById('register-btn')?.addEventListener('click', (e) => {
    e.preventDefault();
    if (document.getElementById('register-modal')) openRegisterWizard();
    else location.href = '/';
  });

  document.querySelectorAll('[data-close-modal]').forEach((el) => {
    el.addEventListener('click', () => closeModal(el.dataset.closeModal));
  });

  document.querySelectorAll('.modal-overlay').forEach((overlay) => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal(overlay.id);
    });
  });
}

function bindAuthForms() {
  const loginForm = document.getElementById('login-form');

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(loginForm);
    try {
      const data = await apiJson('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: fd.get('email'),
          password: fd.get('password')
        })
      });
      setStoredUser(data.user);
      closeModal('login-modal');
      updateHeaderAuth();
      loginForm.reset();
      window.dispatchEvent(new CustomEvent('auth-changed', { detail: data.user }));
    } catch (err) {
      if (typeof showToast === 'function') showToast(err.message, 'error');
      else alert(err.message);
    }
  });

  document.getElementById('profile-btn')?.addEventListener('click', (e) => {
    if (!getStoredUser()) {
      e.preventDefault();
      openModal('login-modal');
    }
  });

  document.getElementById('logout-btn')?.addEventListener('click', async () => {
    try {
      await apiJson('/api/auth/logout', { method: 'POST' });
    } catch {
      /* ignore */
    }
    setStoredUser(null);
    updateHeaderAuth();
    location.reload();
  });
}

async function syncSessionUser() {
  try {
    const data = await apiJson('/api/auth/me');
    setStoredUser(data.user);
  } catch {
    setStoredUser(null);
  }
  updateHeaderAuth();
}

document.addEventListener('DOMContentLoaded', () => {
  bindModals();
  bindAuthForms();
  bindRegisterWizard();
  syncSessionUser();
  if (new URLSearchParams(location.search).get('login') === '1') {
    openModal('login-modal');
  }
});
