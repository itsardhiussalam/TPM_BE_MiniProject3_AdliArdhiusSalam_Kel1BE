const TOKEN_KEY = 'atj_token';
const USER_KEY = 'atj_user';

const AUTH_EXPIRED_CODES = new Set([
  'TOKEN_MISSING',
  'TOKEN_INVALID',
  'TOKEN_EXPIRED',
]);

let statusListener = null;

export function registerStatusListener(fn) {
  statusListener = fn;
}

function notifyStatus(state, text) {
  if (typeof statusListener === 'function') {
    statusListener(state, text);
  }
}

export class ApiError extends Error {
  constructor(status, code, message, details = []) {
    super(message || 'Terjadi kesalahan pada server.');
    this.name = 'ApiError';
    this.status = status;
    this.code = code || 'UNKNOWN_ERROR';
    this.details = Array.isArray(details) ? details : [];
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthSession(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function setStoredUser(user) {
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function redirectToLogin() {
  clearAuthSession();
  if (!window.location.pathname.endsWith('/login.html')) {
    window.location.replace('/login.html');
  }
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body = undefined,
    auth = true,
    silent = false,
  } = options;

  const headers = {};
  const isFormData = body instanceof FormData;

  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  if (!silent) {
    notifyStatus('loading', 'Memproses...');
  }

  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body:
        body === undefined
          ? undefined
          : isFormData
            ? body
            : JSON.stringify(body),
    });
  } catch {
    if (!silent) notifyStatus('error', 'Koneksi Gagal');
    throw new ApiError(0, 'NETWORK_ERROR', 'Tidak dapat terhubung ke server. Pastikan server berjalan.');
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok || (payload && payload.success === false)) {
    const code = payload?.code || 'INTERNAL_SERVER_ERROR';
    const message = payload?.message || `Permintaan gagal (HTTP ${response.status}).`;
    const details = payload?.details || [];

    if (!silent) notifyStatus('error', 'Error');

    if (auth && response.status === 401 && AUTH_EXPIRED_CODES.has(code)) {
      redirectToLogin();
    }

    throw new ApiError(response.status, code, message, details);
  }

  if (!silent) notifyStatus('idle', 'Online');
  return payload;
}

export async function downloadAuthenticatedCsv(path, fallbackFilename = 'asset-tracker-journals.csv') {
  const token = getToken();
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  notifyStatus('loading', 'Mengekspor CSV...');

  let response;
  try {
    response = await fetch(path, { method: 'GET', headers });
  } catch {
    notifyStatus('error', 'Koneksi Gagal');
    throw new ApiError(0, 'NETWORK_ERROR', 'Tidak dapat terhubung ke server.');
  }

  if (!response.ok) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    const code = payload?.code || 'EXPORT_FAILED';
    const message = payload?.message || `Gagal export CSV (HTTP ${response.status}).`;
    notifyStatus('error', 'Error');
    if (response.status === 401 && AUTH_EXPIRED_CODES.has(code)) {
      redirectToLogin();
    }
    throw new ApiError(response.status, code, message, payload?.details || []);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : fallbackFilename;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  notifyStatus('idle', 'Online');
  return filename;
}

export function buildQueryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      query.set(key, String(value).trim());
    }
  });
  const str = query.toString();
  return str ? `?${str}` : '';
}
