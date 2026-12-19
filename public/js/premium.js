import {
  apiRequest,
  downloadAuthenticatedCsv,
  buildQueryString,
  setStoredUser,
} from './api.js';
import { getActiveJournalFilters } from './dashboard.js';
import {
  el,
  showToast,
  showProgress,
  hideProgress,
  setFormAlert,
  clearFormAlert,
  openConfirmModal,
  formatUsd,
  formatSignedUsd,
  formatSignedPercent,
  formatDateTime,
  formatRemainingTime,
} from './ui.js';

let premiumState = {
  user: null,
  activePendingPayment: null,
  premiumPriceUsd: 5,
  premiumDurationDays: 30,
  payments: [],
  onRoleChanged: () => {},
};

export function syncPremiumButtonState(user, pendingPayment = premiumState.activePendingPayment) {
  premiumState.user = user;
  if (pendingPayment !== undefined) {
    premiumState.activePendingPayment = pendingPayment;
  }

  const btn = document.getElementById('btnPremium');
  if (!btn) return;

  if (!user || user.role === 'ADMIN') {
    btn.classList.add('hidden');
    return;
  }

  btn.classList.remove('hidden', 'is-pending', 'is-active');

  if (user.role === 'PREMIUM') {
    const remaining = user.premiumExpiresAt ? formatRemainingTime(user.premiumExpiresAt) : 'Aktif';
    btn.textContent = `Premium • ${remaining}`;
    btn.classList.add('is-active');
  } else if (premiumState.activePendingPayment) {
    btn.textContent = 'Transaksi Pending';
    btn.classList.add('is-pending');
  } else {
    btn.textContent = `Upgrade ($${premiumState.premiumPriceUsd})`;
  }
}

export async function refreshPaymentSummarySilently(user) {
  if (!user || user.role === 'ADMIN') return;
  premiumState.user = user;
  try {
    const res = await apiRequest('/api/payments/me', { silent: true });
    premiumState.payments = res.data.payments || [];
    premiumState.activePendingPayment = res.data.activePendingPayment || null;
    premiumState.premiumPriceUsd = res.data.premiumPriceUsd ?? 5;
    premiumState.premiumDurationDays = res.data.premiumDurationDays ?? 30;
    if (res.data.premiumExpiresAt && user.role === 'PREMIUM') {
      user.premiumExpiresAt = res.data.premiumExpiresAt;
    }
    syncPremiumButtonState(user, premiumState.activePendingPayment);
  } catch {
    syncPremiumButtonState(user, null);
  }
}

function showModalSubState(mode) {
  const loading = document.getElementById('premiumLoadingState');
  const offer = document.getElementById('premiumOfferState');
  const pending = document.getElementById('premiumPendingState');
  const active = document.getElementById('premiumActiveState');
  const titleEl = document.getElementById('upgradeModalTitle');
  const subtitleEl = document.getElementById('upgradeModalSubtitle');

  loading.classList.toggle('hidden', mode !== 'loading');
  offer.classList.toggle('hidden', mode !== 'offer');
  pending.classList.toggle('hidden', mode !== 'pending');
  active.classList.toggle('hidden', mode !== 'active');

  if (mode === 'active') {
    titleEl.textContent = 'Status Langganan Premium';
    subtitleEl.textContent = 'Akses penuh seluruh fitur analitik & export CSV aktif.';
  } else if (mode === 'pending') {
    titleEl.textContent = 'Transaksi Upgrade Pending';
    subtitleEl.textContent = 'Selesaikan atau batalkan tagihan yang masih menunggu konfirmasi.';
  } else if (mode === 'offer') {
    titleEl.textContent = 'Upgrade ke Asset Tracker PRO';
    subtitleEl.textContent = 'Pembayaran simulasi (dummy) dalam mata uang USD.';
  } else {
    titleEl.textContent = 'Paket Premium';
    subtitleEl.textContent = 'Memeriksa status langganan Anda...';
  }
}

function renderPaymentHistory(payments = []) {
  const section = document.getElementById('paymentHistorySection');
  const list = document.getElementById('paymentHistoryList');
  if (!section || !list) return;

  list.replaceChildren();
  if (!payments.length) {
    section.classList.add('hidden');
    return;
  }

  section.classList.remove('hidden');
  payments.forEach((p) => {
    const statusClass =
      p.status === 'PAID'
        ? 'perf-badge perf-gain'
        : p.status === 'FAILED'
          ? 'perf-badge perf-loss'
          : 'perf-badge perf-breakeven';

    list.appendChild(
      el('div', { className: 'payment-history-item' }, [
        el('div', {}, [
          el('span', { className: 'mono', textContent: p.orderCode }),
          el('span', { className: 'text-muted', textContent: ` • ${p.method} • ${formatUsd(p.amount)}` }),
        ]),
        el('span', { className: statusClass, textContent: p.status }),
      ]),
    );
  });
}

function renderPremiumModalContent() {
  const user = premiumState.user;

  if (user?.role === 'PREMIUM') {
    document.getElementById('activeRemainingTime').textContent = formatRemainingTime(user.premiumExpiresAt);
    document.getElementById('activeExpiresAt').textContent = user.premiumExpiresAt
      ? formatDateTime(user.premiumExpiresAt)
      : 'Aktif Permanen';
    showModalSubState('active');
  } else if (premiumState.activePendingPayment) {
    const p = premiumState.activePendingPayment;
    document.getElementById('pendingOrderCode').textContent = p.orderCode;
    document.getElementById('pendingAmount').textContent = formatUsd(p.amount);
    document.getElementById('pendingMethod').textContent = p.method;
    document.getElementById('pendingCreatedAt').textContent = formatDateTime(p.createdAt);
    showModalSubState('pending');
  } else {
    document.getElementById('offerPriceText').textContent = `$${premiumState.premiumPriceUsd}`;
    document.getElementById('offerDurationText').textContent = `/ ${premiumState.premiumDurationDays} hari`;
    showModalSubState('offer');
  }

  renderPaymentHistory(premiumState.payments);
  syncPremiumButtonState(user, premiumState.activePendingPayment);
}

export async function openPremiumModal() {
  const modal = document.getElementById('upgradeModal');
  const alertEl = document.getElementById('upgradeAlert');
  if (!modal) return;

  clearFormAlert(alertEl);
  showModalSubState('loading');
  document.getElementById('paymentHistorySection')?.classList.add('hidden');
  modal.showModal();

  try {
    const [meRes, payRes] = await Promise.all([
      apiRequest('/api/users/me', { silent: true }),
      apiRequest('/api/payments/me', { silent: true }),
    ]);

    premiumState.user = meRes.data.user;
    setStoredUser(premiumState.user);
    premiumState.payments = payRes.data.payments || [];
    premiumState.activePendingPayment = payRes.data.activePendingPayment || null;
    premiumState.premiumPriceUsd = payRes.data.premiumPriceUsd ?? 5;
    premiumState.premiumDurationDays = payRes.data.premiumDurationDays ?? 30;

    renderPremiumModalContent();
  } catch (error) {
    showModalSubState('offer');
    setFormAlert(alertEl, error.message, 'error');
  }
}

async function handleCheckoutSubmit(event) {
  event.preventDefault();
  const alertEl = document.getElementById('upgradeAlert');
  const submitBtn = document.getElementById('btnStartCheckout');
  const method = document.getElementById('paymentMethodSelect')?.value || 'QRIS';

  clearFormAlert(alertEl);
  submitBtn.disabled = true;
  submitBtn.textContent = 'Membuat order...';

  try {
    const res = await apiRequest('/api/payments/checkout', {
      method: 'POST',
      body: { method },
    });

    premiumState.activePendingPayment = res.data.payment;
    premiumState.payments = [res.data.payment, ...premiumState.payments];
    renderPremiumModalContent();
    showToast(`Transaksi ${res.data.payment.orderCode} dibuat. Silakan konfirmasi pembayaran.`, 'warning');
  } catch (error) {
    setFormAlert(alertEl, error.message, 'error');
    if (error.code === 'INVALID_PAYMENT_STATE') {
      await openPremiumModal();
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Buat Transaksi Upgrade';
  }
}

async function handleConfirmPayment() {
  const pending = premiumState.activePendingPayment;
  if (!pending) return;

  const alertEl = document.getElementById('upgradeAlert');
  const confirmBtn = document.getElementById('btnConfirmPayment');
  const cancelBtn = document.getElementById('btnCancelPayment');

  clearFormAlert(alertEl);
  confirmBtn.disabled = true;
  cancelBtn.disabled = true;
  showProgress('Konfirmasi Pembayaran', 'Transaksi', 55, 'Mengaktifkan paket Premium...');

  try {
    const res = await apiRequest(`/api/payments/${encodeURIComponent(pending.orderCode)}/confirm`, {
      method: 'POST',
    });

    premiumState.user = res.data.user;
    setStoredUser(premiumState.user);
    premiumState.activePendingPayment = null;
    premiumState.payments = premiumState.payments.map((p) =>
      p.orderCode === res.data.payment.orderCode ? res.data.payment : p,
    );

    renderPremiumModalContent();
    showProgress('Konfirmasi Pembayaran', 'Berhasil', 100, 'Akun Anda kini PREMIUM!');
    hideProgress(1400);

    const emailNote = res.data.emailSent
      ? ' Email konfirmasi upgrade telah dikirim.'
      : '';
    showToast(`Upgrade berhasil! Akun kini PREMIUM.${emailNote}`, 'success');
    setFormAlert(alertEl, 'Pembayaran dikonfirmasi. Semua fitur Premium telah aktif!', 'success');

    premiumState.onRoleChanged(res.data.user);
  } catch (error) {
    hideProgress();
    setFormAlert(alertEl, error.message, 'error');
    showToast(error.message, 'error');
  } finally {
    confirmBtn.disabled = false;
    cancelBtn.disabled = false;
  }
}

async function handleCancelPayment() {
  const pending = premiumState.activePendingPayment;
  if (!pending) return;

  const confirmed = await openConfirmModal({
    title: 'Batalkan Transaksi Upgrade?',
    message: `Order ${pending.orderCode} (${formatUsd(pending.amount)}) akan ditandai FAILED.`,
    confirmLabel: 'Batalkan Order',
    confirmVariant: 'danger',
  });
  if (!confirmed) return;

  const alertEl = document.getElementById('upgradeAlert');
  clearFormAlert(alertEl);

  try {
    const res = await apiRequest(`/api/payments/${encodeURIComponent(pending.orderCode)}/cancel`, {
      method: 'POST',
    });

    premiumState.activePendingPayment = null;
    premiumState.payments = premiumState.payments.map((p) =>
      p.orderCode === res.data.payment.orderCode ? res.data.payment : p,
    );
    renderPremiumModalContent();
    setFormAlert(alertEl, `Transaksi ${pending.orderCode} dibatalkan.`, 'info');
    showToast('Transaksi pending dibatalkan.', 'info');
  } catch (error) {
    setFormAlert(alertEl, error.message, 'error');
    showToast(error.message, 'error');
  }
}

/* ==================== SUMMARY ANALYTICS ==================== */

export async function loadAnalyticsView(user) {
  premiumState.user = user;
  const lockCard = document.getElementById('analyticsLockCard');
  const content = document.getElementById('analyticsContent');
  if (!lockCard || !content) return;

  if (user.role !== 'PREMIUM') {
    lockCard.classList.remove('hidden');
    content.classList.add('hidden');
    return;
  }

  lockCard.classList.add('hidden');
  content.classList.remove('hidden');

  try {
    const res = await apiRequest('/api/journals/stats/analytics');
    renderAnalyticsData(res.data);
  } catch (error) {
    if (error.code === 'PREMIUM_REQUIRED') {
      lockCard.classList.remove('hidden');
      content.classList.add('hidden');
    }
    showToast(error.message, 'error');
  }
}

function renderAnalyticsData(data) {
  const {
    overview = {},
    groups = [],
    byPositionType = [],
    byCategory = [],
    confidenceBuckets = [],
    monthlyTrend = [],
  } = data;

  const avgRoiEl = document.getElementById('anaAvgRoi');
  const avgRoiVal = overview.avgRoiPercent;
  avgRoiEl.textContent = avgRoiVal === null || avgRoiVal === undefined ? '-' : formatSignedPercent(avgRoiVal);
  avgRoiEl.className = `stat-value ${avgRoiVal > 0 ? 'text-emerald' : avgRoiVal < 0 ? 'text-rose' : 'text-gold'}`;

  document.getElementById('anaTotalGroups').textContent = String(overview.totalGroups ?? 0);
  document.getElementById('anaWLSummary').textContent =
    `${overview.gainCount ?? 0} / ${overview.lossCount ?? 0} / ${overview.breakevenCount ?? 0}`;
  document.getElementById('anaAvgConfidence').textContent =
    `${Number(overview.overallAvgConfidence ?? 0).toFixed(1)}%`;

  const best = overview.bestPerformer;
  const worst = overview.worstPerformer;
  document.getElementById('anaBestTicker').textContent = best ? `${best.ticker} (${best.directionGroup})` : '-';
  document.getElementById('anaBestRoi').textContent = best ? formatSignedPercent(best.roiPercent) : '-';
  document.getElementById('anaWorstTicker').textContent = worst ? `${worst.ticker} (${worst.directionGroup})` : '-';
  document.getElementById('anaWorstRoi').textContent = worst ? formatSignedPercent(worst.roiPercent) : '-';

  // DCA Table
  const tbody = document.getElementById('analyticsGroupsBody');
  const empty = document.getElementById('analyticsEmptyState');
  tbody.replaceChildren();

  if (groups.length === 0) {
    empty.classList.remove('hidden');
  } else {
    empty.classList.add('hidden');
    groups.forEach((g) => {
      const dirBadge = el('span', {
        className: g.directionGroup === 'BEARISH' ? 'type-badge type-short' : 'type-badge type-long',
        textContent: g.directionGroup,
      });

      const statusBadge = !g.hasMarketPrice
        ? el('span', { className: 'perf-badge perf-breakeven', textContent: 'NO MARKET' })
        : el('span', {
            className:
              g.status === 'GAIN'
                ? 'perf-badge perf-gain'
                : g.status === 'LOSS'
                  ? 'perf-badge perf-loss'
                  : 'perf-badge perf-breakeven',
            textContent: g.status,
          });

      const roiClass = !g.hasMarketPrice
        ? 'mono text-muted'
        : g.roiPercent > 0
          ? 'mono text-emerald'
          : g.roiPercent < 0
            ? 'mono text-rose'
            : 'mono';

      tbody.appendChild(
        el('tr', {}, [
          el('td', { className: 'ticker-cell', textContent: g.ticker }),
          el('td', {}, [dirBadge]),
          el('td', { className: 'mono', textContent: String(g.entryCount) }),
          el('td', { className: 'mono', textContent: formatUsd(g.avgEntryPrice) }),
          el('td', { className: 'mono', textContent: g.hasMarketPrice ? formatUsd(g.currentPrice) : 'N/A' }),
          el('td', { className: roiClass, textContent: g.hasMarketPrice ? formatSignedUsd(g.nominalDiff) : '-' }),
          el('td', { className: roiClass, textContent: g.hasMarketPrice ? formatSignedPercent(g.roiPercent) : '-' }),
          el('td', { className: 'mono', textContent: g.hasMarketPrice ? formatSignedPercent(g.diffFromMarketPercent) : '-' }),
          el('td', {}, [statusBadge]),
        ]),
      );
    });
  }

  // Distribusi Kategori
  const maxCatCount = Math.max(1, ...byCategory.map((c) => c.count || 0));
  renderBarList(
    'anaCategoryBars',
    byCategory.map((c) => ({
      label: `${c.categoryName} (avg ${Number(c.avgConfidence || 0).toFixed(0)}%)`,
      valueText: `${c.count} entri`,
      percent: ((c.count || 0) / maxCatCount) * 100,
      tone: 'gold',
    })),
  );

  // Bucket Keyakinan
  const maxBucket = Math.max(1, ...confidenceBuckets.map((b) => b.count || 0));
  renderBarList(
    'anaBucketBars',
    confidenceBuckets.map((b) => ({
      label: b.label,
      valueText: `${b.count} entri`,
      percent: ((b.count || 0) / maxBucket) * 100,
      tone: b.label.includes('>=') ? 'emerald' : b.label.includes('<') ? 'rose' : 'gold',
    })),
  );

  // Confidence per Tipe
  renderBarList(
    'anaTypeConfidenceBars',
    byPositionType.map((t) => ({
      label: `${t.positionType.replace('_', ' ')} (${t.count} entri)`,
      valueText: `${Number(t.avgConfidence || 0).toFixed(1)}%`,
      percent: Math.min(100, Number(t.avgConfidence || 0)),
      tone: t.positionType === 'LONG' ? 'emerald' : t.positionType === 'SHORT' ? 'rose' : 'gold',
    })),
  );

  // Trend 6 bulan
  const trendContainer = document.getElementById('anaTrendChart');
  trendContainer.replaceChildren();
  const maxTrend = Math.max(1, ...monthlyTrend.map((m) => m.count || 0));

  monthlyTrend.forEach((m) => {
    const heightPct = m.count > 0 ? Math.max(8, (m.count / maxTrend) * 100) : 0;
    trendContainer.appendChild(
      el('div', { className: 'trend-col' }, [
        el('span', { className: 'trend-count', textContent: String(m.count) }),
        el('div', { className: 'trend-bar-wrap' }, [
          el('div', { className: 'trend-bar', style: `height: ${heightPct}%;` }),
        ]),
        el('span', { className: 'trend-label', textContent: m.label }),
      ]),
    );
  });
}

function renderBarList(containerId, items) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.replaceChildren();

  if (!items.length) {
    container.appendChild(el('p', { className: 'empty-desc', textContent: 'Belum ada data.' }));
    return;
  }

  items.forEach((item) => {
    const fillClass =
      item.tone === 'emerald'
        ? 'bar-fill fill-emerald'
        : item.tone === 'rose'
          ? 'bar-fill fill-rose'
          : 'bar-fill';

    container.appendChild(
      el('div', { className: 'bar-item' }, [
        el('div', { className: 'bar-item-meta' }, [
          el('span', { textContent: item.label }),
          el('strong', { textContent: item.valueText }),
        ]),
        el('div', { className: 'bar-track' }, [
          el('div', { className: fillClass, style: `width: ${Math.max(0, Math.min(100, item.percent))}%;` }),
        ]),
      ]),
    );
  });
}

export async function handleExportCsv() {
  if (premiumState.user?.role !== 'PREMIUM') {
    showToast('Export CSV khusus pengguna PREMIUM. Membuka menu upgrade...', 'warning');
    openPremiumModal();
    return;
  }

  try {
    const filters = getActiveJournalFilters();
    const qs = buildQueryString(filters);
    const filename = await downloadAuthenticatedCsv(`/api/journals/export${qs}`);
    showToast(`Laporan berhasil diunduh: ${filename}`, 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

export function initPremiumFeatures(user, { onRoleChanged }) {
  premiumState.user = user;
  premiumState.onRoleChanged = onRoleChanged;

  document.getElementById('btnPremium')?.addEventListener('click', openPremiumModal);
  document.getElementById('analyticsUpgradeBtn')?.addEventListener('click', openPremiumModal);
  document.getElementById('checkoutForm')?.addEventListener('submit', handleCheckoutSubmit);
  document.getElementById('btnConfirmPayment')?.addEventListener('click', handleConfirmPayment);
  document.getElementById('btnCancelPayment')?.addEventListener('click', handleCancelPayment);
  document.getElementById('btnExportCsv')?.addEventListener('click', handleExportCsv);
  document.getElementById('btnRefreshAnalytics')?.addEventListener('click', () => {
    loadAnalyticsView(premiumState.user);
  });

  refreshPaymentSummarySilently(user);
}
