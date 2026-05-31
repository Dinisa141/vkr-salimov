function showToast(message, type = 'info') {
  let box = document.getElementById('toast-box');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toast-box';
    box.className = 'toast-box';
    document.body.appendChild(box);
  }
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  box.appendChild(el);
  setTimeout(() => {
    el.classList.add('toast-hide');
    setTimeout(() => el.remove(), 300);
  }, 3500);
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let pageLoading = 0;

function setPageLoading(on) {
  let el = document.getElementById('page-loader');
  if (!el) {
    el = document.createElement('div');
    el.id = 'page-loader';
    el.className = 'page-loader';
    el.innerHTML = '<div class="page-loader-spin"></div>';
    document.body.appendChild(el);
  }
  pageLoading += on ? 1 : -1;
  if (pageLoading < 0) pageLoading = 0;
  el.hidden = pageLoading === 0;
}

/**
 * Диалог подтверждения. Возвращает true/false.
 */
function confirmAction({ title, message, confirmText = 'Подтвердить', cancelText = 'Отмена', collect }) {
  return new Promise((resolve) => {
    let overlay = document.getElementById('confirm-modal');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'confirm-modal';
      overlay.className = 'modal-overlay';
      overlay.innerHTML = `
        <div class="modal confirm-modal" role="dialog" aria-modal="true">
          <h2 id="confirm-title"></h2>
          <div id="confirm-body" class="confirm-body"></div>
          <div class="confirm-actions">
            <button type="button" class="btn-text" id="confirm-cancel"></button>
            <button type="button" class="btn" id="confirm-ok"></button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
    }

    const titleEl = overlay.querySelector('#confirm-title');
    const bodyEl = overlay.querySelector('#confirm-body');
    const okBtn = overlay.querySelector('#confirm-ok');
    const cancelBtn = overlay.querySelector('#confirm-cancel');

    titleEl.textContent = title;
    bodyEl.innerHTML = message;
    okBtn.textContent = confirmText;
    cancelBtn.textContent = cancelText;

    const close = (result) => {
      overlay.classList.remove('open');
      document.body.style.overflow = '';
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', onCancel);
      overlay.removeEventListener('click', onBackdrop);
      resolve(result);
    };

    const onOk = () => {
      if (typeof collect === 'function') {
        close(collect(bodyEl));
      } else {
        close(true);
      }
    };
    const onCancel = () => close(false);
    const onBackdrop = (e) => {
      if (e.target === overlay) close(false);
    };

    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', onCancel);
    overlay.addEventListener('click', onBackdrop);

    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    okBtn.focus();
  });
}
