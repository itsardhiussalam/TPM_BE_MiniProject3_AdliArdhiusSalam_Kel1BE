import {
  apiRequest,
  getToken,
  setStoredUser,
  clearAuthSession,
  registerStatusListener,
} from './api.js';
import {
  setAsyncStatus,
  showToast,
  openConfirmModal,
  renderAvatarInto,
  roleBadgeClass,
} from './ui.js';
import {
  initDashboard,
  initProfileControls,
  openProfileModal,
  updateDashboardUser,
  loadBasicStats,
} from './dashboard.js';
import {
  initPremiumFeatures,
  openPremiumModal,
  loadAnalyticsView,
  syncPremiumButtonState,
} from './premium.js';
import { initAdminPanel } from './admin.js';

registerStatusListener(setAsyncStatus);

let currentUser = null;
let activeTab = 'journals';

function renderNavbarUser(user) {
  currentUser = user;
  const cluster = document.getElementById('userNavCluster');
  const avatar = document.getElementById('navAvatar');
  const nameEl = document.getElementById('navUserName');
  const roleBadge = document.getElementById('navRoleBadge');
  const lockBadge = document.getElementById('analyticsLockBadge');

  cluster.classList.remove('hidden');
  renderAvatarInto(avatar, user);
  nameEl.textContent = user.name;
  roleBadge.textContent = user.role;
  roleBadge.className = roleBadgeClass(user.role);

  if (lockBadge) {
    lockBadge.classList.toggle('hidden', user.role === 'PREMIUM');
  }

  syncPremiumButtonState(user);
}

function setupDialogDismissButtons() {
  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-close-dialog');
      document.getElementById(id)?.close();
    });
  });

  // Tutup modal jika klik area backdrop di luar dialog
  document.querySelectorAll('dialog.glass-modal').forEach((dialog) => {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog && dialog.id !== 'confirmModal') {
        dialog.close();
      }
    });
  });
}

function switchWorkspaceTab(tabName) {
  activeTab = tabName;
  const isJournals = tabName === 'journals';

  const tabJournalsBtn = document.getElementById('tabJournalsBtn');
  const tabAnalyticsBtn = document.getElementById('tabAnalyticsBtn');
  const journalView = document.getElementById('journalView');
  const analyticsView = document.getElementById('analyticsView');

  tabJournalsBtn.classList.toggle('active', isJournals);
  tabJournalsBtn.setAttribute('aria-selected', String(isJournals));
  tabAnalyticsBtn.classList.toggle('active', !isJournals);
  tabAnalyticsBtn.setAttribute('aria-selected', String(!isJournals));

  journalView.classList.toggle('hidden', !isJournals);
  analyticsView.classList.toggle('hidden', isJournals);

  if (!isJournals) {
    loadAnalyticsView(currentUser);
  }
}

async function handleLogout() {
  const confirmed = await openConfirmModal({
    title: 'Keluar dari Akun?',
    message: 'Sesi login Anda di browser ini akan diakhiri.',
    confirmLabel: 'Keluar',
    confirmVariant: 'danger',
  });
  if (!confirmed) return;

  clearAuthSession();
  window.location.replace('/login.html');
}

async function bootstrap() {
  if (!getToken()) {
    window.location.replace('/login.html');
    return;
  }

  setupDialogDismissButtons();
  const sessionLoader = document.getElementById('sessionLoader');
  const userWorkspace = document.getElementById('userWorkspace');
  const adminSection = document.getElementById('adminSection');

  try {
    const res = await apiRequest('/api/users/me', { silent: true });
    currentUser = res.data.user;
    setStoredUser(currentUser);
  } catch (error) {
    showToast(error.message || 'Sesi tidak valid.', 'error');
    clearAuthSession();
    window.location.replace('/login.html');
    return;
  }

  sessionLoader.classList.add('hidden');
  renderNavbarUser(currentUser);

  document.getElementById('btnProfile')?.addEventListener('click', openProfileModal);
  document.getElementById('btnLogout')?.addEventListener('click', handleLogout);

  initProfileControls(currentUser, {
    onUserUpdated: (updatedUser) => {
      renderNavbarUser(updatedUser);
      updateDashboardUser(updatedUser);
    },
  });

  if (currentUser.role === 'ADMIN') {
    // ADMIN murni operasional user: sembunyikan seluruh workspace jurnal/analytics/export
    userWorkspace.classList.add('hidden');
    adminSection.classList.remove('hidden');
    await initAdminPanel(currentUser);
    return;
  }

  // Mode User (FREE / PREMIUM)
  adminSection.classList.add('hidden');
  userWorkspace.classList.remove('hidden');

  document.getElementById('tabJournalsBtn')?.addEventListener('click', () => switchWorkspaceTab('journals'));
  document.getElementById('tabAnalyticsBtn')?.addEventListener('click', () => switchWorkspaceTab('analytics'));

  initPremiumFeatures(currentUser, {
    onRoleChanged: async (updatedUser) => {
      renderNavbarUser(updatedUser);
      updateDashboardUser(updatedUser);
      await loadBasicStats();
      if (activeTab === 'analytics') {
        await loadAnalyticsView(updatedUser);
      }
    },
  });

  await initDashboard(currentUser, {
    onUserUpdated: (updatedUser) => renderNavbarUser(updatedUser),
    onOpenPremium: openPremiumModal,
  });
}

document.addEventListener('DOMContentLoaded', bootstrap);
