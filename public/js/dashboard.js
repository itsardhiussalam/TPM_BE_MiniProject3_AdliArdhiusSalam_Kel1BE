import { apiRequest, buildQueryString, setStoredUser } from './api.js';
import {
  el,
  showToast,
  showProgress,
  hideProgress,
  setFormAlert,
  clearFormAlert,
  setFieldError,
  clearFieldErrors,
  applyZodDetailsToFields,
  openConfirmModal,
  formatUsd,
  formatDateTime,
  positionBadgeClass,
  positionLabel,
  renderAvatarInto,
} from './ui.js';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

let state = {
  user: null,
  categories: [],
  journals: [],
  editingId: null,
  sortOrder: 'desc',
  page: 1,
  limit: 10,
  totalPages: 1,
  searchTimer: null,
  onUserUpdated: () => {},
  onOpenPremium: () => {},
};

export function getActiveJournalFilters() {
  const search = document.getElementById('searchInput')?.value.trim() || '';
  const categoryId = document.getElementById('filterCategory')?.value || '';
  const positionType = document.getElementById('filterPositionType')?.value || '';

  return {
    search,
    categoryId,
    positionType,
    sortBy: 'createdAt',
    order: state.sortOrder,
  };
}

function syncSortArrowButton() {
  const btn = document.getElementById('sortOrderBtn');
  if (!btn) return;
  const label = state.sortOrder === 'asc' ? 'Ascending' : 'Descending';
  btn.dataset.order = state.sortOrder;
  btn.dataset.tooltip = label;
  btn.setAttribute('aria-label', `Urutan ${label}`);
}

export function updateDashboardUser(user) {
  state.user = user;
  refreshProfileModalHeader();
}

function setFormMode(mode, entry = null) {
  const formTitle = document.getElementById('formTitle');
  const formModeBadge = document.getElementById('formModeBadge');
  const submitBtn = document.getElementById('submitBtn');
  const cancelEditBtn = document.getElementById('cancelEditBtn');
  const entryIdInput = document.getElementById('entryId');
  const tickerInput = document.getElementById('assetTicker');
  const categorySelect = document.getElementById('assetClass');
  const positionSelect = document.getElementById('positionType');
  const priceInput = document.getElementById('entryPrice');
  const confidenceInput = document.getElementById('confidenceScore');
  const noteInput = document.getElementById('strategyNote');

  clearFormAlert(document.getElementById('formAlert'));
  clearFieldErrors([
    [tickerInput, document.getElementById('errorTicker')],
    [categorySelect, document.getElementById('errorClass')],
    [positionSelect, document.getElementById('errorPositionType')],
    [priceInput, document.getElementById('errorPrice')],
    [confidenceInput, document.getElementById('errorConfidence')],
    [noteInput, document.getElementById('errorStrategyNote')],
  ]);

  if (mode === 'edit' && entry) {
    state.editingId = entry.id;
    entryIdInput.value = String(entry.id);
    tickerInput.value = entry.ticker;
    categorySelect.value = String(entry.categoryId);
    positionSelect.value = entry.positionType;
    priceInput.value = String(entry.entryPrice);
    confidenceInput.value = String(entry.confidenceScore);
    noteInput.value = entry.strategyNote || '';

    formTitle.textContent = `Edit Jurnal ${entry.ticker}`;
    formModeBadge.textContent = 'EDIT MODE';
    submitBtn.textContent = 'Perbarui Jurnal';
    cancelEditBtn.classList.remove('hidden');
  } else {
    state.editingId = null;
    entryIdInput.value = '';
    document.getElementById('tradeForm')?.reset();
    formTitle.textContent = 'Catat Aset Baru';
    formModeBadge.textContent = 'CREATE MODE';
    submitBtn.textContent = 'Simpan ke Jurnal';
    cancelEditBtn.classList.add('hidden');
  }
}

async function loadCategories() {
  const formSelect = document.getElementById('assetClass');
  const filterSelect = document.getElementById('filterCategory');
  if (!formSelect || !filterSelect) return;

  try {
    const res = await apiRequest('/api/categories', { silent: true });
    state.categories = res.data.categories || [];

    formSelect.replaceChildren(el('option', { value: '', textContent: 'Pilih kategori' }));
    filterSelect.replaceChildren(el('option', { value: '', textContent: 'Semua Kategori' }));

    state.categories.forEach((cat) => {
      formSelect.appendChild(el('option', { value: cat.id, textContent: cat.name }));
      filterSelect.appendChild(el('option', { value: cat.id, textContent: cat.name }));
    });
  } catch (error) {
    showToast(`Gagal memuat kategori: ${error.message}`, 'error');
  }
}

export async function loadBasicStats() {
  try {
    const res = await apiRequest('/api/journals/stats/basic', { silent: true });
    const stats = res.data;

    document.getElementById('statTotalEntries').textContent = String(stats.total ?? 0);
    document.getElementById('statSpotCount').textContent = String(stats.spotBuyCount ?? 0);
    document.getElementById('statLongCount').textContent = String(stats.longCount ?? 0);
    document.getElementById('statShortCount').textContent = String(stats.shortCount ?? 0);

    renderQuotaBanner(stats);
  } catch (error) {
    showToast(`Gagal memuat ringkasan: ${error.message}`, 'error');
  }
}

function renderQuotaBanner(stats) {
  const banner = document.getElementById('quotaBanner');
  if (!banner) return;

  if (state.user?.role !== 'FREE' || stats.limit === null) {
    banner.classList.add('hidden');
    return;
  }

  const total = Number(stats.total || 0);
  const limit = Number(stats.limit || 10);
  const pct = Math.min(100, (total / limit) * 100);

  const titleEl = document.getElementById('quotaBannerTitle');
  const descEl = document.getElementById('quotaBannerDesc');
  const fillEl = document.getElementById('quotaFill');

  banner.classList.remove('hidden', 'quota-warning', 'quota-full');
  fillEl.style.width = `${pct}%`;

  if (total > limit) {
    banner.classList.add('quota-full');
    titleEl.textContent = `Kuota Jurnal FREE Terlampaui: ${total} / ${limit} jurnal`;
    descEl.textContent =
      'Jurnal lama tetap aman (bisa dilihat, diedit, dan dihapus), namun entri baru diblokir sampai total < 10 atau upgrade ke Premium.';
  } else if (total === limit) {
    banner.classList.add('quota-full');
    titleEl.textContent = `Kuota Jurnal FREE Penuh: ${total} / ${limit} jurnal`;
    descEl.textContent =
      'Upgrade ke Premium untuk mencatat jurnal tanpa batas, membuka Analytics DCA, dan Export CSV.';
  } else if (total >= limit - 2) {
    banner.classList.add('quota-warning');
    titleEl.textContent = `Kuota Jurnal FREE Hampir Penuh: ${total} / ${limit} jurnal`;
    descEl.textContent = `Tersisa ${limit - total} slot gratis lagi sebelum batas akun FREE tercapai.`;
  } else {
    titleEl.textContent = `Kuota Jurnal FREE: ${total} / ${limit} jurnal`;
    descEl.textContent = `Tersisa ${limit - total} slot gratis. Upgrade ke Premium untuk akses tanpa batas.`;
  }
}

export async function loadJournals(page = state.page) {
  state.page = Math.max(1, page);
  const tbody = document.getElementById('journalTableBody');
  const loader = document.getElementById('tableLoader');
  const emptyState = document.getElementById('emptyState');
  const paginationBar = document.getElementById('journalPagination');

  if (!tbody) return;
  loader.classList.remove('hidden');
  emptyState.classList.add('hidden');
  tbody.replaceChildren();

  try {
    const filters = getActiveJournalFilters();
    const qs = buildQueryString({
      ...filters,
      page: state.page,
      limit: state.limit,
    });

    const res = await apiRequest(`/api/journals${qs}`);
    const { journals, pagination } = res.data;
    state.journals = journals || [];
    state.totalPages = pagination?.totalPages || 1;
    state.page = pagination?.page || 1;

    if (state.journals.length === 0) {
      emptyState.classList.remove('hidden');
      paginationBar.classList.add('hidden');
    } else {
      state.journals.forEach((entry) => {
        tbody.appendChild(buildJournalRow(entry));
      });
      renderPagination(pagination);
    }
  } catch (error) {
    showToast(error.message, 'error');
    emptyState.classList.remove('hidden');
    paginationBar.classList.add('hidden');
  } finally {
    loader.classList.add('hidden');
  }
}

function buildJournalRow(entry) {
  const noteBtn = el('button', {
    type: 'button',
    className: 'btn-note',
    textContent: entry.strategyNote ? 'Lihat Catatan' : 'Kosong',
    onClick: () => openNoteModal(entry),
  });

  const editBtn = el('button', {
    type: 'button',
    className: 'btn-icon edit',
    textContent: 'Edit',
    onClick: () => {
      setFormMode('edit', entry);
      document.getElementById('assetTicker')?.focus();
    },
  });

  const deleteBtn = el('button', {
    type: 'button',
    className: 'btn-icon delete',
    textContent: 'Hapus',
    onClick: () => handleDeleteJournal(entry),
  });

  return el('tr', {}, [
    el('td', { className: 'ticker-cell', textContent: entry.ticker }),
    el('td', { textContent: entry.category?.name || '-' }),
    el('td', {}, [
      el('span', {
        className: positionBadgeClass(entry.positionType),
        textContent: positionLabel(entry.positionType),
      }),
    ]),
    el('td', { className: 'price-cell', textContent: formatUsd(entry.entryPrice) }),
    el('td', { className: 'mono', textContent: `${entry.confidenceScore}%` }),
    el('td', {}, [noteBtn]),
    el('td', { className: 'text-right' }, [
      el('div', { className: 'action-group' }, [editBtn, deleteBtn]),
    ]),
  ]);
}

function renderPagination(pagination) {
  const bar = document.getElementById('journalPagination');
  const info = document.getElementById('journalPaginationInfo');
  const label = document.getElementById('journalPageLabel');
  const prevBtn = document.getElementById('journalPrevBtn');
  const nextBtn = document.getElementById('journalNextBtn');

  if (!pagination || pagination.total === 0) {
    bar.classList.add('hidden');
    return;
  }

  bar.classList.remove('hidden');
  info.textContent = `Total ${pagination.total} jurnal (halaman ${pagination.page} dari ${pagination.totalPages})`;
  label.textContent = `${pagination.page} / ${pagination.totalPages}`;
  prevBtn.disabled = pagination.page <= 1;
  nextBtn.disabled = pagination.page >= pagination.totalPages;
}

function openNoteModal(entry) {
  const modal = document.getElementById('noteModal');
  if (!modal) return;
  document.getElementById('modalAssetTitle').textContent = `${entry.ticker} — ${positionLabel(entry.positionType)}`;
  document.getElementById('modalNoteDate').textContent = `Dicatat pada: ${formatDateTime(entry.createdAt)}`;
  document.getElementById('modalNoteContent').textContent =
    entry.strategyNote?.trim() || 'Tidak ada catatan strategi untuk entri ini.';
  modal.showModal();
}

async function handleJournalSubmit(event) {
  event.preventDefault();

  const tickerInput = document.getElementById('assetTicker');
  const categorySelect = document.getElementById('assetClass');
  const positionSelect = document.getElementById('positionType');
  const priceInput = document.getElementById('entryPrice');
  const confidenceInput = document.getElementById('confidenceScore');
  const noteInput = document.getElementById('strategyNote');
  const alertEl = document.getElementById('formAlert');
  const submitBtn = document.getElementById('submitBtn');

  const errorTicker = document.getElementById('errorTicker');
  const errorClass = document.getElementById('errorClass');
  const errorPositionType = document.getElementById('errorPositionType');
  const errorPrice = document.getElementById('errorPrice');
  const errorConfidence = document.getElementById('errorConfidence');
  const errorStrategyNote = document.getElementById('errorStrategyNote');

  clearFormAlert(alertEl);
  clearFieldErrors([
    [tickerInput, errorTicker],
    [categorySelect, errorClass],
    [positionSelect, errorPositionType],
    [priceInput, errorPrice],
    [confidenceInput, errorConfidence],
    [noteInput, errorStrategyNote],
  ]);

  const ticker = tickerInput.value.trim().toUpperCase();
  const categoryId = Number(categorySelect.value);
  const positionType = positionSelect.value;
  const entryPrice = Number(priceInput.value);
  const confidenceScore = Number(confidenceInput.value);
  const strategyNote = noteInput.value.trim();

  let valid = true;
  if (!ticker || ticker.length > 20) {
    setFieldError(tickerInput, errorTicker, 'Ticker wajib diisi (1–20 karakter).');
    valid = false;
  }
  if (!Number.isInteger(categoryId) || categoryId < 1) {
    setFieldError(categorySelect, errorClass, 'Pilih kategori aset terlebih dahulu.');
    valid = false;
  }
  if (!Number.isFinite(entryPrice) || entryPrice <= 0) {
    setFieldError(priceInput, errorPrice, 'Harga entry harus berupa angka > 0.');
    valid = false;
  }
  if (!Number.isInteger(confidenceScore) || confidenceScore < 1 || confidenceScore > 100) {
    setFieldError(confidenceInput, errorConfidence, 'Tingkat keyakinan harus bilangan bulat 1–100.');
    valid = false;
  }
  if (strategyNote.length > 2000) {
    setFieldError(noteInput, errorStrategyNote, 'Catatan maksimal 2000 karakter.');
    valid = false;
  }
  if (!valid) return;

  const isEdit = Boolean(state.editingId);
  const payload = {
    ticker,
    categoryId,
    positionType,
    entryPrice,
    confidenceScore,
    strategyNote: strategyNote || undefined,
  };

  submitBtn.disabled = true;
  submitBtn.textContent = isEdit ? 'Memperbarui...' : 'Menyimpan...';

  try {
    if (isEdit) {
      await apiRequest(`/api/journals/${state.editingId}`, {
        method: 'PUT',
        body: payload,
      });
      showToast(`Jurnal ${ticker} berhasil diperbarui.`, 'success');
    } else {
      await apiRequest('/api/journals', {
        method: 'POST',
        body: payload,
      });
      showToast(`Jurnal ${ticker} berhasil ditambahkan.`, 'success');
    }

    setFormMode('create');
    await Promise.all([loadJournals(isEdit ? state.page : 1), loadBasicStats()]);
  } catch (error) {
    applyZodDetailsToFields(error.details, {
      ticker: { input: tickerInput, error: errorTicker },
      categoryId: { input: categorySelect, error: errorClass },
      positionType: { input: positionSelect, error: errorPositionType },
      entryPrice: { input: priceInput, error: errorPrice },
      confidenceScore: { input: confidenceInput, error: errorConfidence },
      strategyNote: { input: noteInput, error: errorStrategyNote },
    });

    if (error.code === 'FREE_QUOTA_EXCEEDED') {
      setFormAlert(alertEl, error.message, 'warning');
      showToast('Kuota akun FREE penuh. Upgrade ke Premium untuk lanjut.', 'warning');
    } else {
      setFormAlert(alertEl, error.message, 'error');
      showToast(error.message, 'error');
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = state.editingId ? 'Perbarui Jurnal' : 'Simpan ke Jurnal';
  }
}

async function handleDeleteJournal(entry) {
  const confirmed = await openConfirmModal({
    title: `Hapus Jurnal ${entry.ticker}?`,
    message: `Entri ${positionLabel(entry.positionType)} pada harga ${formatUsd(entry.entryPrice)} akan dihapus permanen.`,
    confirmLabel: 'Ya, Hapus',
    confirmVariant: 'danger',
  });
  if (!confirmed) return;

  try {
    await apiRequest(`/api/journals/${entry.id}`, { method: 'DELETE' });
    showToast(`Jurnal ${entry.ticker} berhasil dihapus.`, 'delete');
    if (state.editingId === entry.id) {
      setFormMode('create');
    }
    const nextPage = state.journals.length === 1 && state.page > 1 ? state.page - 1 : state.page;
    await Promise.all([loadJournals(nextPage), loadBasicStats()]);
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function resetFilters() {
  document.getElementById('searchInput').value = '';
  document.getElementById('filterCategory').value = '';
  document.getElementById('filterPositionType').value = '';
  state.sortOrder = 'desc';
  syncSortArrowButton();
  loadJournals(1);
}

/* ==================== PROFILE & AVATAR (dipakai semua role) ==================== */

export function refreshProfileModalHeader() {
  if (!state.user) return;
  const meta = document.getElementById('profileModalMeta');
  const nameInput = document.getElementById('profileNameInput');
  const preview = document.getElementById('profileAvatarPreview');
  const deleteBtn = document.getElementById('btnDeleteAvatar');

  if (meta) meta.textContent = `${state.user.email} • Tier ${state.user.role}`;
  if (nameInput) nameInput.value = state.user.name || '';
  if (preview) renderAvatarInto(preview, state.user);
  if (deleteBtn) deleteBtn.classList.toggle('hidden', !state.user.avatarPath);
}

export function openProfileModal() {
  const modal = document.getElementById('profileModal');
  if (!modal) return;
  clearFormAlert(document.getElementById('profileAlert'));
  setFieldError(document.getElementById('profileNameInput'), document.getElementById('errorProfileName'), '');
  setFieldError(document.getElementById('avatarFileInput'), document.getElementById('errorAvatar'), '');
  document.getElementById('avatarFileInput').value = '';
  refreshProfileModalHeader();
  modal.showModal();
}

export function initProfileControls(user, { onUserUpdated }) {
  state.user = user;
  state.onUserUpdated = onUserUpdated;

  const fileInput = document.getElementById('avatarFileInput');
  const uploadBtn = document.getElementById('btnUploadAvatar');
  const deleteBtn = document.getElementById('btnDeleteAvatar');
  const preview = document.getElementById('profileAvatarPreview');
  const errorAvatar = document.getElementById('errorAvatar');
  const nameForm = document.getElementById('profileNameForm');
  const nameInput = document.getElementById('profileNameInput');
  const errorName = document.getElementById('errorProfileName');
  const profileAlert = document.getElementById('profileAlert');
  const saveNameBtn = document.getElementById('btnSaveProfileName');

  fileInput?.addEventListener('change', () => {
    setFieldError(fileInput, errorAvatar, '');
    const file = fileInput.files?.[0];
    if (!file) {
      renderAvatarInto(preview, state.user);
      return;
    }
    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      setFieldError(fileInput, errorAvatar, 'Format harus JPG, JPEG, PNG, atau WEBP.');
      fileInput.value = '';
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setFieldError(fileInput, errorAvatar, 'Ukuran gambar melebihi batas 2 MB.');
      fileInput.value = '';
      return;
    }
    const objUrl = URL.createObjectURL(file);
    const img = document.createElement('img');
    img.src = objUrl;
    img.alt = 'Preview Avatar Baru';
    img.onload = () => URL.revokeObjectURL(objUrl);
    preview.replaceChildren(img);
  });

  uploadBtn?.addEventListener('click', async () => {
    setFieldError(fileInput, errorAvatar, '');
    const file = fileInput.files?.[0];
    if (!file) {
      setFieldError(fileInput, errorAvatar, 'Pilih file gambar terlebih dahulu.');
      return;
    }

    const formData = new FormData();
    formData.append('avatar', file);

    uploadBtn.disabled = true;
    showProgress('Upload Avatar', 'Multer', 45, 'Mengunggah gambar profil...');

    try {
      const res = await apiRequest('/api/users/me/avatar', {
        method: 'PUT',
        body: formData,
      });
      state.user = res.data.user;
      setStoredUser(state.user);
      state.onUserUpdated(state.user);
      refreshProfileModalHeader();
      fileInput.value = '';
      showProgress('Upload Avatar', 'Selesai', 100, 'Avatar berhasil diperbarui!');
      hideProgress(1200);
      showToast('Foto profil berhasil diperbarui.', 'success');
    } catch (error) {
      hideProgress();
      setFieldError(fileInput, errorAvatar, error.message);
      showToast(error.message, 'error');
    } finally {
      uploadBtn.disabled = false;
    }
  });

  deleteBtn?.addEventListener('click', async () => {
    const confirmed = await openConfirmModal({
      title: 'Hapus Foto Profil?',
      message: 'Foto profil Anda akan dihapus dari server dan kembali ke inisial nama.',
      confirmLabel: 'Hapus Avatar',
      confirmVariant: 'danger',
    });
    if (!confirmed) return;

    deleteBtn.disabled = true;
    try {
      const res = await apiRequest('/api/users/me/avatar', { method: 'DELETE' });
      state.user = res.data.user;
      setStoredUser(state.user);
      state.onUserUpdated(state.user);
      refreshProfileModalHeader();
      fileInput.value = '';
      showToast('Foto profil berhasil dihapus.', 'delete');
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      deleteBtn.disabled = false;
    }
  });

  nameForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormAlert(profileAlert);
    setFieldError(nameInput, errorName, '');

    const name = nameInput.value.trim();
    if (name.length < 2 || name.length > 100) {
      setFieldError(nameInput, errorName, 'Nama harus antara 2–100 karakter.');
      return;
    }

    saveNameBtn.disabled = true;
    try {
      const res = await apiRequest('/api/users/me', {
        method: 'PATCH',
        body: { name },
      });
      state.user = res.data.user;
      setStoredUser(state.user);
      state.onUserUpdated(state.user);
      refreshProfileModalHeader();
      setFormAlert(profileAlert, 'Nama profil berhasil diperbarui.', 'success');
      showToast('Nama profil disimpan.', 'success');
    } catch (error) {
      applyZodDetailsToFields(error.details, {
        name: { input: nameInput, error: errorName },
      });
      setFormAlert(profileAlert, error.message, 'error');
      showToast(error.message, 'error');
    } finally {
      saveNameBtn.disabled = false;
    }
  });
}

export async function initDashboard(user, { onUserUpdated, onOpenPremium }) {
  state.user = user;
  state.onUserUpdated = onUserUpdated;
  state.onOpenPremium = onOpenPremium;

  document.getElementById('tradeForm')?.addEventListener('submit', handleJournalSubmit);
  document.getElementById('cancelEditBtn')?.addEventListener('click', () => setFormMode('create'));
  document.getElementById('quotaUpgradeBtn')?.addEventListener('click', () => state.onOpenPremium());
  document.getElementById('btnResetFilters')?.addEventListener('click', resetFilters);

  document.getElementById('closeModalBtn')?.addEventListener('click', () => {
    document.getElementById('noteModal')?.close();
  });
  document.getElementById('closeModalFooterBtn')?.addEventListener('click', () => {
    document.getElementById('noteModal')?.close();
  });

  const searchInput = document.getElementById('searchInput');
  searchInput?.addEventListener('input', () => {
    window.clearTimeout(state.searchTimer);
    state.searchTimer = window.setTimeout(() => loadJournals(1), 280);
  });

  ['filterCategory', 'filterPositionType'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', () => loadJournals(1));
  });

  document.getElementById('sortOrderBtn')?.addEventListener('click', () => {
    state.sortOrder = state.sortOrder === 'desc' ? 'asc' : 'desc';
    syncSortArrowButton();
    loadJournals(1);
  });

  syncSortArrowButton();

  document.getElementById('journalPrevBtn')?.addEventListener('click', () => {
    if (state.page > 1) loadJournals(state.page - 1);
  });
  document.getElementById('journalNextBtn')?.addEventListener('click', () => {
    if (state.page < state.totalPages) loadJournals(state.page + 1);
  });

  await loadCategories();
  await Promise.all([loadJournals(1), loadBasicStats()]);
}
