const TOAST_TTL_MS = 3800;

export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);

  Object.entries(props).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (key === 'className') {
      node.className = value;
    } else if (key === 'textContent') {
      node.textContent = String(value);
    } else if (key === 'dataset' && typeof value === 'object') {
      Object.entries(value).forEach(([dk, dv]) => {
        if (dv !== undefined && dv !== null) {
          node.dataset[dk] = String(dv);
        }
      });
    } else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else {
      node.setAttribute(key, String(value));
    }
  });

  const list = Array.isArray(children) ? children : [children];
  list.forEach((child) => {
    if (child === undefined || child === null || child === false) return;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  });

  return node;
}

export function setAsyncStatus(state = 'idle', text = 'Online') {
  const pill = document.getElementById('asyncStatus');
  const label = document.getElementById('asyncStatusText');
  if (!pill || !label) return;

  pill.classList.remove('status-idle', 'status-loading', 'status-error');
  if (state === 'loading') {
    pill.classList.add('status-loading');
  } else if (state === 'error') {
    pill.classList.add('status-error');
  } else {
    pill.classList.add('status-idle');
  }
  label.textContent = text;
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = el('div', {
    className: `toast toast-${type}`,
    role: 'status',
    textContent: message,
  });

  container.appendChild(toast);

  window.setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(18px)';
    toast.style.transition = 'opacity 0.22s ease, transform 0.22s ease';
    window.setTimeout(() => toast.remove(), 240);
  }, TOAST_TTL_MS);
}

export function showProgress(title, label, percent, statusText) {
  const card = document.getElementById('progressCard');
  if (!card) return;
  document.getElementById('progressCardTitle').textContent = title;
  document.getElementById('progressCardLabel').textContent = label;
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  document.getElementById('progressCardPercent').textContent = `${clamped}%`;
  document.getElementById('progressCardFill').style.width = `${clamped}%`;
  document.getElementById('progressCardStatus').textContent = statusText;
  card.classList.remove('hidden');
}

export function hideProgress(delayMs = 0) {
  const card = document.getElementById('progressCard');
  if (!card) return;
  if (delayMs > 0) {
    window.setTimeout(() => card.classList.add('hidden'), delayMs);
  } else {
    card.classList.add('hidden');
  }
}

export function setFormAlert(alertEl, message, type = 'error') {
  if (!alertEl) return;
  alertEl.className = `alert-banner alert-${type}`;
  alertEl.textContent = message;
  alertEl.classList.remove('hidden');
}

export function clearFormAlert(alertEl) {
  if (!alertEl) return;
  alertEl.textContent = '';
  alertEl.className = 'alert-banner hidden';
}

export function setFieldError(inputEl, errorEl, message = '') {
  if (inputEl) {
    inputEl.classList.toggle('input-error', Boolean(message));
  }
  if (errorEl) {
    errorEl.textContent = message;
  }
}

export function clearFieldErrors(pairs) {
  pairs.forEach(([inputEl, errorEl]) => setFieldError(inputEl, errorEl, ''));
}

export function applyZodDetailsToFields(details, fieldMap) {
  if (!Array.isArray(details)) return;
  details.forEach((item) => {
    const target = fieldMap[item.field];
    if (target) {
      setFieldError(target.input, target.error, item.message);
    }
  });
}

export function openConfirmModal({
  title = 'Konfirmasi Tindakan',
  message = 'Apakah Anda yakin ingin melanjutkan?',
  confirmLabel = 'Ya, Lanjutkan',
  confirmVariant = 'danger',
} = {}) {
  const dialog = document.getElementById('confirmModal');
  const titleEl = document.getElementById('confirmModalTitle');
  const msgEl = document.getElementById('confirmModalMessage');
  const okBtn = document.getElementById('confirmOkBtn');
  const cancelBtn = document.getElementById('confirmCancelBtn');
  const closeBtn = document.getElementById('confirmCloseBtn');

  if (!dialog || !okBtn || !cancelBtn) {
    return Promise.resolve(false);
  }

  titleEl.textContent = title;
  msgEl.textContent = message;
  okBtn.textContent = confirmLabel;
  okBtn.className =
    confirmVariant === 'primary'
      ? 'btn btn-primary'
      : confirmVariant === 'emerald'
        ? 'btn btn-emerald'
        : 'btn btn-danger';
  okBtn.style.flex = 'none';

  return new Promise((resolve) => {
    let settled = false;

    const cleanup = (result) => {
      if (settled) return;
      settled = true;
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', onCancel);
      closeBtn?.removeEventListener('click', onCancel);
      dialog.removeEventListener('cancel', onCancel);
      if (dialog.open) dialog.close();
      resolve(result);
    };

    const onOk = () => cleanup(true);
    const onCancel = (e) => {
      if (e) e.preventDefault?.();
      cleanup(false);
    };

    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', onCancel);
    closeBtn?.addEventListener('click', onCancel);
    dialog.addEventListener('cancel', onCancel);

    dialog.showModal();
  });
}

export function formatUsd(value, decimals = 2) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '-';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: Math.max(decimals, 4),
  }).format(num);
}

export function formatSignedUsd(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '-';
  const sign = num > 0 ? '+' : '';
  return `${sign}${formatUsd(num)}`;
}

export function formatSignedPercent(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '-';
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(2)}%`;
}

export function formatDate(iso) {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso) {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRemainingTime(expiresAtIso) {
  if (!expiresAtIso) return 'Tidak ada batas waktu';
  const target = new Date(expiresAtIso).getTime();
  if (Number.isNaN(target)) return '-';

  const diffMs = target - Date.now();
  if (diffMs <= 0) return 'Kedaluwarsa';

  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days} hari ${hours} jam`;
  if (hours > 0) return `${hours} jam ${minutes} mnt`;
  return `${Math.max(1, minutes)} menit`;
}

export function getInitials(name = 'U') {
  const parts = String(name || 'U').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function renderAvatarInto(containerEl, user) {
  if (!containerEl) return;
  containerEl.replaceChildren();
  if (user?.avatarPath) {
    const img = document.createElement('img');
    img.src = user.avatarPath;
    img.alt = `Avatar ${user.name || 'User'}`;
    img.addEventListener('error', () => {
      containerEl.replaceChildren(document.createTextNode(getInitials(user?.name)));
    });
    containerEl.appendChild(img);
  } else {
    containerEl.textContent = getInitials(user?.name);
  }
}

export function positionBadgeClass(positionType) {
  if (positionType === 'LONG') return 'type-badge type-long';
  if (positionType === 'SHORT') return 'type-badge type-short';
  return 'type-badge type-spot';
}

export function positionLabel(positionType) {
  if (positionType === 'SPOT_BUY') return 'SPOT BUY';
  return positionType || '-';
}

export function roleBadgeClass(role) {
  if (role === 'ADMIN') return 'role-badge role-admin';
  if (role === 'PREMIUM') return 'role-badge role-premium';
  return 'role-badge role-free';
}
