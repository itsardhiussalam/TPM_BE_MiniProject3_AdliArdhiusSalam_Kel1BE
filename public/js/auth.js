import {
  apiRequest,
  getToken,
  setAuthSession,
  registerStatusListener,
} from './api.js';
import {
  setAsyncStatus,
  showToast,
  setFormAlert,
  clearFormAlert,
  setFieldError,
  clearFieldErrors,
  applyZodDetailsToFields,
} from './ui.js';

registerStatusListener(setAsyncStatus);

// Jika token sudah valid, langsung arahkan ke dashboard
async function checkExistingSession() {
  if (!getToken()) return;
  try {
    await apiRequest('/api/users/me', { silent: true });
    window.location.replace('/index.html');
  } catch {
    // Biarkan tetap di halaman login
  }
}

function setupPasswordToggles() {
  document.querySelectorAll('[data-toggle-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-toggle-target');
      const input = document.getElementById(targetId);
      if (!input) return;
      const isPassword = input.type === 'password';
      input.type = isPassword ? 'text' : 'password';
      btn.textContent = isPassword ? 'Tutup' : 'Lihat';
    });
  });
}

function initAuthPage() {
  const tabLoginBtn = document.getElementById('tabLoginBtn');
  const tabRegisterBtn = document.getElementById('tabRegisterBtn');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');

  const loginEmail = document.getElementById('loginEmail');
  const loginPassword = document.getElementById('loginPassword');
  const errorLoginEmail = document.getElementById('errorLoginEmail');
  const errorLoginPassword = document.getElementById('errorLoginPassword');
  const loginAlert = document.getElementById('loginAlert');
  const loginSubmitBtn = document.getElementById('loginSubmitBtn');

  const registerName = document.getElementById('registerName');
  const registerEmail = document.getElementById('registerEmail');
  const registerPassword = document.getElementById('registerPassword');
  const errorRegisterName = document.getElementById('errorRegisterName');
  const errorRegisterEmail = document.getElementById('errorRegisterEmail');
  const errorRegisterPassword = document.getElementById('errorRegisterPassword');
  const registerAlert = document.getElementById('registerAlert');
  const registerSubmitBtn = document.getElementById('registerSubmitBtn');

  function switchTab(mode) {
    const isLogin = mode === 'login';
    tabLoginBtn.classList.toggle('active', isLogin);
    tabLoginBtn.setAttribute('aria-selected', String(isLogin));
    tabRegisterBtn.classList.toggle('active', !isLogin);
    tabRegisterBtn.setAttribute('aria-selected', String(!isLogin));

    loginForm.classList.toggle('hidden', !isLogin);
    registerForm.classList.toggle('hidden', isLogin);

    clearFormAlert(loginAlert);
    clearFormAlert(registerAlert);
  }

  tabLoginBtn.addEventListener('click', () => switchTab('login'));
  tabRegisterBtn.addEventListener('click', () => switchTab('register'));

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormAlert(loginAlert);
    clearFieldErrors([
      [loginEmail, errorLoginEmail],
      [loginPassword, errorLoginPassword],
    ]);

    const email = loginEmail.value.trim().toLowerCase();
    const password = loginPassword.value;
    let valid = true;

    if (!email || !email.includes('@')) {
      setFieldError(loginEmail, errorLoginEmail, 'Masukkan alamat email yang valid.');
      valid = false;
    }
    if (!password) {
      setFieldError(loginPassword, errorLoginPassword, 'Password wajib diisi.');
      valid = false;
    }
    if (!valid) return;

    loginSubmitBtn.disabled = true;
    loginSubmitBtn.textContent = 'Memproses...';

    try {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password },
        auth: false,
      });

      setAuthSession(res.data.token, res.data.user);
      showToast(`Selamat datang, ${res.data.user.name}!`, 'success');
      window.setTimeout(() => window.location.replace('/index.html'), 300);
    } catch (error) {
      applyZodDetailsToFields(error.details, {
        email: { input: loginEmail, error: errorLoginEmail },
        password: { input: loginPassword, error: errorLoginPassword },
      });
      setFormAlert(loginAlert, error.message, error.status === 429 ? 'warning' : 'error');
      showToast(error.message, 'error');
    } finally {
      loginSubmitBtn.disabled = false;
      loginSubmitBtn.textContent = 'Masuk ke Dashboard';
    }
  });

  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormAlert(registerAlert);
    clearFieldErrors([
      [registerName, errorRegisterName],
      [registerEmail, errorRegisterEmail],
      [registerPassword, errorRegisterPassword],
    ]);

    const name = registerName.value.trim();
    const email = registerEmail.value.trim().toLowerCase();
    const password = registerPassword.value;
    let valid = true;

    if (name.length < 2 || name.length > 100) {
      setFieldError(registerName, errorRegisterName, 'Nama harus antara 2–100 karakter.');
      valid = false;
    }
    if (!email || !email.includes('@')) {
      setFieldError(registerEmail, errorRegisterEmail, 'Masukkan alamat email yang valid.');
      valid = false;
    }
    if (password.length < 6 || password.length > 72) {
      setFieldError(registerPassword, errorRegisterPassword, 'Password harus 6–72 karakter.');
      valid = false;
    }
    if (!valid) return;

    registerSubmitBtn.disabled = true;
    registerSubmitBtn.textContent = 'Mendaftarkan...';

    try {
      const res = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: { name, email, password },
        auth: false,
      });

      setAuthSession(res.data.token, res.data.user);
      const mailNote = res.data.emailSent
        ? ' Email sambutan telah dikirim.'
        : ' (Notifikasi email tidak terkirim, akun tetap aktif.)';
      showToast(`Registrasi berhasil!${mailNote}`, 'success');
      window.setTimeout(() => window.location.replace('/index.html'), 450);
    } catch (error) {
      applyZodDetailsToFields(error.details, {
        name: { input: registerName, error: errorRegisterName },
        email: { input: registerEmail, error: errorRegisterEmail },
        password: { input: registerPassword, error: errorRegisterPassword },
      });
      setFormAlert(registerAlert, error.message, error.status === 429 ? 'warning' : 'error');
      showToast(error.message, 'error');
    } finally {
      registerSubmitBtn.disabled = false;
      registerSubmitBtn.textContent = 'Daftar Sekarang';
    }
  });

  setupPasswordToggles();
  checkExistingSession();
}

document.addEventListener('DOMContentLoaded', initAuthPage);
