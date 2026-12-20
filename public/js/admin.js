import { apiRequest, buildQueryString } from './api.js';
import {
  el,
  showToast,
  setFormAlert,
  clearFormAlert,
  setFieldError,
  applyZodDetailsToFields,
  formatDate,
  formatRemainingTime,
  roleBadgeClass,
} from './ui.js';

let adminState = {
  currentUser: null,
  page: 1,
  limit: 10,
  totalPages: 1,
  searchTimer: null,
  activeAction: null, // { mode: 'name' | 'password' | 'role', targetUser }
};

async function loadAdminUsers(page = adminState.page) {
  adminState.page = Math.max(1, page);
  const tbody = document.getElementById('adminUsersBody');
  const loader = document.getElementById('adminTableLoader');
  const empty = document.getElementById('adminEmptyState');
  const paginationBar = document.getElementById('adminPagination');

  if (!tbody) return;
  loader.classList.remove('hidden');
  empty.classList.add('hidden');
  tbody.replaceChildren();

  try {
    const search = document.getElementById('adminSearchInput')?.value.trim() || '';
    const role = document.getElementById('adminRoleFilter')?.value || '';
    const qs = buildQueryString({
      search,
      role,
      page: adminState.page,
      limit: adminState.limit,
    });

    const res = await apiRequest(`/api/admin/users${qs}`);
    const { users, totalNonAdminUsers, pagination } = res.data;
    adminState.totalPages = pagination?.totalPages || 1;
    adminState.page = pagination?.page || 1;

    const totalUsersBadge = document.getElementById('adminTotalUsersBadge');
    if (totalUsersBadge && typeof totalNonAdminUsers === 'number') {
      totalUsersBadge.textContent = `Total User: ${totalNonAdminUsers}`;
    }

    if (!users || users.length === 0) {
      empty.classList.remove('hidden');
      paginationBar.classList.add('hidden');
      return;
    }

    users.forEach((u) => tbody.appendChild(buildAdminRow(u)));
    renderAdminPagination(pagination);
  } catch (error) {
    showToast(error.message, 'error');
    empty.classList.remove('hidden');
    paginationBar.classList.add('hidden');
  } finally {
    loader.classList.add('hidden');
  }
}

function buildAdminRow(targetUser) {
  const isSelf = targetUser.id === adminState.currentUser?.id;
  const isAdminTarget = targetUser.role === 'ADMIN';
  const roleLocked = isSelf || isAdminTarget;

  const btnName = el('button', {
    type: 'button',
    className: 'btn-icon edit',
    textContent: 'Rename',
    disabled: isAdminTarget && !isSelf ? 'disabled' : undefined,
    title: isAdminTarget && !isSelf ? 'Tidak boleh mengubah sesama ADMIN' : 'Ganti nama user',
    onClick: () => openAdminActionModal('name', targetUser),
  });

  const btnPass = el('button', {
    type: 'button',
    className: 'btn-icon edit',
    textContent: 'Reset Pass',
    disabled: isAdminTarget && !isSelf ? 'disabled' : undefined,
    title: isAdminTarget && !isSelf ? 'Tidak boleh mengubah sesama ADMIN' : 'Reset password user',
    onClick: () => openAdminActionModal('password', targetUser),
  });

  const btnRole = el('button', {
    type: 'button',
    className: 'btn-icon btn-role-toggle',
    textContent: targetUser.role === 'PREMIUM' ? 'Ke FREE' : 'Ke PRO',
    disabled: roleLocked ? 'disabled' : undefined,
    title: roleLocked ? 'Role akun ini tidak dapat diubah' : 'Ubah tier FREE <-> PREMIUM',
    onClick: () => openAdminActionModal('role', targetUser),
  });

  const premiumInfo =
    targetUser.role === 'PREMIUM'
      ? formatRemainingTime(targetUser.premiumExpiresAt)
      : '-';

  return el('tr', {}, [
    el('td', { className: 'mono', textContent: `#${targetUser.id}` }),
    el('td', { className: 'ticker-cell', textContent: `${targetUser.name}${isSelf ? ' (Anda)' : ''}` }),
    el('td', { textContent: targetUser.email }),
    el('td', {}, [el('span', { className: roleBadgeClass(targetUser.role), textContent: targetUser.role })]),
    el('td', { className: 'mono text-muted', textContent: premiumInfo }),
    el('td', { className: 'mono text-muted', textContent: formatDate(targetUser.createdAt) }),
    el('td', { className: 'text-right' }, [
      el('div', { className: 'action-group' }, [btnName, btnPass, btnRole]),
    ]),
  ]);
}

function renderAdminPagination(pagination) {
  const bar = document.getElementById('adminPagination');
  const info = document.getElementById('adminPaginationInfo');
  const label = document.getElementById('adminPageLabel');
  const prevBtn = document.getElementById('adminPrevBtn');
  const nextBtn = document.getElementById('adminNextBtn');

  if (!pagination || pagination.total === 0) {
    bar.classList.add('hidden');
    return;
  }

  bar.classList.remove('hidden');
  info.textContent = `Total ${pagination.total} pengguna (halaman ${pagination.page} dari ${pagination.totalPages})`;
  label.textContent = `${pagination.page} / ${pagination.totalPages}`;
  prevBtn.disabled = pagination.page <= 1;
  nextBtn.disabled = pagination.page >= pagination.totalPages;
}

function openAdminActionModal(mode, targetUser) {
  adminState.activeAction = { mode, targetUser };
  const modal = document.getElementById('adminActionModal');
  const titleEl = document.getElementById('adminModalTitle');
  const subtitleEl = document.getElementById('adminModalSubtitle');
  const nameField = document.getElementById('adminNameField');
  const passField = document.getElementById('adminPasswordField');
  const roleField = document.getElementById('adminRoleField');
  const alertEl = document.getElementById('adminModalAlert');

  clearFormAlert(alertEl);
  nameField.classList.add('hidden');
  passField.classList.add('hidden');
  roleField.classList.add('hidden');

  setFieldError(document.getElementById('adminNewName'), document.getElementById('errorAdminName'), '');
  setFieldError(document.getElementById('adminNewPassword'), document.getElementById('errorAdminPassword'), '');
  setFieldError(document.getElementById('adminNewRole'), document.getElementById('errorAdminRole'), '');

  subtitleEl.textContent = `${targetUser.name} (${targetUser.email}) — Role saat ini: ${targetUser.role}`;

  if (mode === 'name') {
    titleEl.textContent = 'Ganti Nama Pengguna';
    nameField.classList.remove('hidden');
    document.getElementById('adminNewName').value = targetUser.name;
  } else if (mode === 'password') {
    titleEl.textContent = 'Reset Password Pengguna';
    passField.classList.remove('hidden');
    document.getElementById('adminNewPassword').value = '';
  } else if (mode === 'role') {
    titleEl.textContent = 'Ubah Tier Langganan';
    roleField.classList.remove('hidden');
    document.getElementById('adminNewRole').value =
      targetUser.role === 'PREMIUM' ? 'FREE' : 'PREMIUM';
  }

  modal.showModal();
}

async function handleAdminActionSubmit(event) {
  event.preventDefault();
  if (!adminState.activeAction) return;

  const { mode, targetUser } = adminState.activeAction;
  const alertEl = document.getElementById('adminModalAlert');
  const submitBtn = document.getElementById('adminModalSubmitBtn');
  clearFormAlert(alertEl);

  let endpoint = '';
  let body = {};
  let fieldMap = {};

  if (mode === 'name') {
    const input = document.getElementById('adminNewName');
    const err = document.getElementById('errorAdminName');
    const name = input.value.trim();
    if (name.length < 2 || name.length > 100) {
      setFieldError(input, err, 'Nama harus antara 2–100 karakter.');
      return;
    }
    endpoint = `/api/admin/users/${targetUser.id}/name`;
    body = { name };
    fieldMap = { name: { input, error: err } };
  } else if (mode === 'password') {
    const input = document.getElementById('adminNewPassword');
    const err = document.getElementById('errorAdminPassword');
    const newPassword = input.value;
    if (newPassword.length < 6 || newPassword.length > 72) {
      setFieldError(input, err, 'Password baru harus 6–72 karakter.');
      return;
    }
    endpoint = `/api/admin/users/${targetUser.id}/password`;
    body = { newPassword };
    fieldMap = { newPassword: { input, error: err } };
  } else if (mode === 'role') {
    const input = document.getElementById('adminNewRole');
    const err = document.getElementById('errorAdminRole');
    endpoint = `/api/admin/users/${targetUser.id}/role`;
    body = { role: input.value };
    fieldMap = { role: { input, error: err } };
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Menyimpan...';

  try {
    await apiRequest(endpoint, { method: 'PATCH', body });
    document.getElementById('adminActionModal')?.close();
    showToast(`Data operasional ${targetUser.email} berhasil diperbarui.`, 'success');
    await loadAdminUsers(adminState.page);
  } catch (error) {
    applyZodDetailsToFields(error.details, fieldMap);
    setFormAlert(alertEl, error.message, 'error');
    showToast(error.message, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Simpan';
  }
}

export async function initAdminPanel(currentUser) {
  adminState.currentUser = currentUser;

  document.getElementById('adminSearchInput')?.addEventListener('input', () => {
    window.clearTimeout(adminState.searchTimer);
    adminState.searchTimer = window.setTimeout(() => loadAdminUsers(1), 280);
  });

  document.getElementById('adminRoleFilter')?.addEventListener('change', () => loadAdminUsers(1));
  document.getElementById('btnRefreshAdminUsers')?.addEventListener('click', () => loadAdminUsers(adminState.page));
  document.getElementById('adminActionForm')?.addEventListener('submit', handleAdminActionSubmit);

  document.getElementById('adminPrevBtn')?.addEventListener('click', () => {
    if (adminState.page > 1) loadAdminUsers(adminState.page - 1);
  });
  document.getElementById('adminNextBtn')?.addEventListener('click', () => {
    if (adminState.page < adminState.totalPages) loadAdminUsers(adminState.page + 1);
  });

  await loadAdminUsers(1);
}
