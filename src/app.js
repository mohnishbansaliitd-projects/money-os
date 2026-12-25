/**
 * Money OS — IITD Edition (v3)
 * Offline-first iPhone PWA UI controller (zero external dependencies).
 * Features: Routine-level Safe-to-Spend hero, on-screen Quick-Log Keypad with
 * stackable brackets + slider + custom tags/Unsorted dump, Today Mini-Log,
 * Nightly Triage Queue, Insights Color Legend, Investing Starter Roadmap,
 * Yulu Wallet, Ask Parents, Subscriptions, SBI/ICICI UPI Sync, and
 * ₹0 Private GitHub Repo CRDT-lite Multi-Device Cloud Sync.
 */

import {
  BUCKETS,
  BUCKET_MAP,
  KEYPAD_SECTIONS,
  QUICK_PRESETS,
  SMART_TAGS,
  RING_FENCE_IDS,
  DISCRETIONARY_IDS,
  getBucketCaps,
  getRingFenceTotal,
  formatINR,
  todayISO,
  nextMonthKey,
  prevMonthKey,
  formatMonthLabel,
  normalizeTag,
  createEmptyState,
  createSampleState,
  ensureMonth,
  toggleRingFence,
  addTransaction,
  updateTransaction,
  deleteTransaction,
  sortTransaction,
  toggleInvestingStep,
  topUpYuluWallet,
  logYuluRide,
  addSubscription,
  deleteSubscription,
  logSubscriptionExpense,
  addParentAskItem,
  cycleParentAskStatus,
  deleteParentAskItem,
  formatParentsWhatsAppList,
  upsertSavedPayee,
  deleteSavedPayee,
  upsertStore,
  deleteStore,
  loadCampusPreset,
  isPendingPaymentActive,
  createPendingStoreIntent,
  ingestExpenseSmsWithPendingMatch,
  PENDING_PAYMENT_TTL_MS,
  setPendingPayment,
  confirmPendingPayment,
  cancelPendingPayment,
  shouldAutoClearPendingForSms,
  getRefundedTotal,
  getNetAmount,
  addTransactionRefund,
  deleteTransactionRefund,
  computeMonthMetrics,
  performMonthEndRollover,
} from './model.js';

import {
  DEFAULT_CAMPUS_ID,
  getCampusPreset,
  listCampusPresets,
} from './campus_presets.js';

import {
  parseUpiQRString,
  buildUpiPaymentURL,
  buildStoreHandoffURL,
  buildPayeeQRPayload,
  hasSignedQrParam,
  formatPayeeBadge,
  findSavedPayeeByQR,
  guessBucketFromQR,
} from './upi_pay.js';

import {
  decodeQRFromVideo,
  decodeQRFromImageFile,
} from './qr_decode.js';

import {
  SAMPLE_UPI_SMS,
  parseBankSMSText,
  parseExpenseSMS,
  parseStatementCSV,
  deduplicateParsed,
  parseDeepLinkParams,
} from './upi_parser.js';

import {
  WIDGET_PRESETS,
  WIDGET_MENU_BUCKETS,
  buildQuickAddUrl,
  buildFocusPadUrl,
  buildScanPayUrl,
  generateScriptableWidgetCode,
} from './widget_kit.js';

import {
  DEFAULT_SYNC_REPO,
  DEFAULT_SYNC_FILE,
  getSyncConfig,
  saveSyncConfig,
  clearSyncConfig,
  isSyncConfigured,
  syncNow,
  buildDevicePairURL,
  parseDevicePairParams,
} from './cloud_sync.js';

import { renderQRSVG } from './qr.js';

import {
  loadState,
  saveState,
  parseImportedJSON,
  downloadBackup,
} from './storage.js';

import { icon, bucketIconName } from './icons.js';

import {
  BAR_PALETTE,
  renderStackedCategoryBar,
  renderDailySpendChart,
  renderWeeklySpendChart,
  renderTagLeakBars,
  renderHeroPacingCurve,
  renderCashFlowSankey,
} from './charts.js';

// ============================================================================
// Constants & Safe Escaping
// ============================================================================

const ESC_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);
}

function makeId(prefix = 'wl') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function cloneState(s) {
  return JSON.parse(JSON.stringify(s));
}

function fmtShortK(n) {
  const num = Math.round(Number(n) || 0);
  if (num >= 1000) {
    const k = num / 1000;
    return `₹${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `₹${num}`;
}

function formatDateHeader(iso) {
  const parts = String(iso || '').split('-').map(Number);
  if (parts.length !== 3 || !parts[0]) return String(iso || '');
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const today = todayISO();
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yesterday = todayISO(y);
  const label = `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]}`;
  if (iso === today) return `TODAY · ${label}`;
  if (iso === yesterday) return `YESTERDAY · ${label}`;
  return label;
}

function formatSyncTime(iso) {
  if (!iso) return 'Not synced yet';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Recently';
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  } catch {
    return 'Recently';
  }
}

function barColorForBucket(bucketId) {
  const idx = BUCKETS.findIndex((b) => b.id === bucketId);
  return BAR_PALETTE[idx >= 0 ? idx % BAR_PALETTE.length : 0];
}

function progressTone(pct, over) {
  if (over || pct > 100) return 'is-terracotta';
  if (pct >= 75) return 'is-amber';
  return 'is-sage';
}

function clampPct(pct) {
  return Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
}

function amountInputStyle(val) {
  const len = Math.max(1, String(val ?? '').length || 1);
  return `width:${Math.min(10, Math.max(2.0, len * 1.1 + 1.0)).toFixed(2)}ch;`;
}

function syncAmountInputWidth(el, val) {
  if (!el) return;
  const len = Math.max(1, String(val ?? '').length || 1);
  el.style.width = `${Math.min(10, Math.max(2.0, len * 1.1 + 1.0)).toFixed(2)}ch`;
}

const ROLLOVER_LABELS = {
  parties: 'Parties',
  campus: 'Campus',
  sda: 'SDA',
  commute: 'Auto/Yulu',
  essentials: 'Essentials',
  subscriptions: 'Subs',
  books: 'Books',
};

const PARENT_STATUS_LABELS = {
  'to-ask': 'To Ask',
  requested: 'Requested',
  got: 'Got',
};

const INVEST_STEPS = [
  { key: 'cushion', title: 'Build ₹10,000 emergency cushion' },
  { key: 'learnBasics', title: 'Learn Nifty 50 Index fund basics' },
  { key: 'directSip', title: 'Start ₹500–₹1,000 Direct SIP' },
];

// ============================================================================
// App State & UI State
// ============================================================================

let state = loadState();
let syncCfg = getSyncConfig();

const ui = {
  tab: 'today',
  kpSection: 'nightmess',
  kpTrayTotal: 0,
  kpTrayParts: [],
  kpEditingAmt: false,
  kpCustomTag: '',
  kpUnsorted: false,
  zenRoutinesOpen: false,
  zenMoreOpen: false,
  zenPulseOpen: false,
  activeSankeyNode: null,
  prevPadAmtStr: '',
  chartMode: 'daily',
  activeDayIdx: -1,
  activeWeekIdx: -1,
  search: '',
  filterBucket: 'all',
  filterTag: null,
  triageIndex: 0,
  triageDrafts: {}, // txId -> { bucketId, note, tagText }
  customAllowanceOpen: false,
  customAllowanceDraft: '',
  parentFormOpen: false,
  subFormOpen: false,
  syncStatus: isSyncConfigured(syncCfg) ? (navigator.onLine === false ? 'offline' : 'local') : 'local',
  syncBusy: false,
  syncError: '',
  shortcutAutoLog: true,
  sheet: null, // null | { type: 'tx'|'wishlist'|'upi'|'pay', ... }
  toastTimer: null,
  pendingManualOpen: false,
  lastUndo: null,
};

// Active camera stream for offline-compatible QR scanner (always stopped on close/tab switch/hidden)
let scanStream = null;
let scanLoopTimer = null;
let scanDecoding = false;
const scanScratchCanvas = document.createElement('canvas');

function stopScanCamera() {
  if (scanLoopTimer) {
    clearInterval(scanLoopTimer);
    scanLoopTimer = null;
  }
  scanDecoding = false;
  if (scanStream) {
    try {
      scanStream.getTracks().forEach((t) => t.stop());
    } catch {}
    scanStream = null;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && scanStream) {
    stopScanCamera();
    if (ui.sheet?.type === 'pay') {
      ui.sheet.cameraActive = false;
      renderSheet();
    }
  }
});

// DOM refs
const viewRoot = document.getElementById('view-root');
const fabAdd = document.getElementById('fab-add');
const sheetBackdrop = document.getElementById('sheet-backdrop');
const sheetEl = document.getElementById('sheet');
const toastWrap = document.getElementById('toast-wrap');
const importInput = document.getElementById('import-file-input');
const upiCsvInput = document.getElementById('upi-csv-input');

// Populate static dock icons
document.querySelectorAll('.tab-btn .tab-icon[data-icon]').forEach((el) => {
  el.innerHTML = icon(el.dataset.icon, 19);
});
if (fabAdd) {
  const span = fabAdd.querySelector('[data-icon="plus"]');
  if (span) span.innerHTML = icon('plus', 24);
}

// ============================================================================
// Theme, Persistence, Sync Helpers & Toast
// ============================================================================

function applyPrivacyMode() {
  const appEl = document.getElementById('app');
  if (!appEl) return;
  if (state.privacyMode) {
    appEl.setAttribute('data-privacy', 'true');
  } else {
    appEl.removeAttribute('data-privacy');
  }
}

function renderDigitRoll(str, prevStr = '') {
  const chars = Array.from(String(str));
  const prevChars = Array.from(String(prevStr));
  return `<span class="digit-roll-wrap">${chars.map((ch, idx) => {
    const fromRight = chars.length - idx;
    const prevIdx = prevChars.length - fromRight;
    const changed = prevStr !== '' && (prevIdx < 0 || prevChars[prevIdx] !== ch);
    return `<span class="digit-slot${changed ? ' digit-enter' : ''}">${esc(ch)}</span>`;
  }).join('')}</span>`;
}

function triggerPadShake() {
  const el = document.querySelector('.v10-amt-well') || document.querySelector('.zen-pad-display');
  if (!el) return;
  el.classList.remove('zen-shake');
  void el.offsetWidth;
  el.classList.add('zen-shake');
  setTimeout(() => { el.classList.remove('zen-shake'); }, 220);
}

function renderPrivacyButton() {
  const on = Boolean(state.privacyMode);
  return `<button type="button" class="icon-btn-44 privacy-toggle${on ? ' active' : ''}" data-action="toggle-privacy" aria-pressed="${on}" aria-label="${on ? 'Show amounts' : 'Hide amounts'}">${icon(on ? 'eye-off' : 'eye', 18)}</button>`;
}

function applyTheme(theme) {
  const mode = theme === 'light' || theme === 'dark' ? theme : 'auto';
  if (mode === 'auto') {
    document.documentElement.removeAttribute('data-theme');
  } else {
    document.documentElement.setAttribute('data-theme', mode);
  }
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = mode === 'dark' || (mode === 'auto' && prefersDark);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', isDark ? '#0B0B0C' : '#FAF9F6');
  const metaStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (metaStatus) metaStatus.setAttribute('content', isDark ? 'black-translucent' : 'default');
  applyPrivacyMode();
}

function commitState(next) {
  state = ensureMonth(next, next.activeMonth);
  saveState(state);
  applyTheme(state.theme);
}

function syncDotClass() {
  if (ui.syncStatus === 'synced' && isSyncConfigured(syncCfg)) return 'is-synced';
  if (ui.syncStatus === 'offline') return 'is-offline';
  return 'is-local';
}

async function runCloudSync(silent = false) {
  syncCfg = getSyncConfig();
  if (!isSyncConfigured(syncCfg)) {
    ui.syncStatus = 'local';
    if (!silent) renderSheet();
    return;
  }
  ui.syncBusy = true;
  ui.syncError = '';
  if (ui.sheet?.type === 'upi' && ui.sheet.mode === 'cloud') renderSheet();

  const res = await syncNow(state, syncCfg);
  ui.syncBusy = false;
  syncCfg = getSyncConfig();

  if (res.status === 'synced' && res.mergedState) {
    commitState(res.mergedState);
    ui.syncStatus = 'synced';
    ui.syncError = '';
    render();
    if (ui.sheet?.type === 'upi') renderSheet();
    if (!silent) showToast(`Synced at ${formatSyncTime(res.syncedAt)}`);
  } else if (res.status === 'offline') {
    ui.syncStatus = 'offline';
    ui.syncError = '';
    render();
    if (ui.sheet?.type === 'upi') renderSheet();
    if (!silent) showToast('Offline — saved locally, will sync later');
  } else {
    ui.syncStatus = 'local';
    ui.syncError = res.message || 'Cloud sync failed.';
    render();
    if (ui.sheet?.type === 'upi') renderSheet();
    if (!silent) showToast(ui.syncError);
  }
}

let cloudPushTimer = null;
function scheduleCloudPush() {
  if (!isSyncConfigured(getSyncConfig()) || navigator.onLine === false) return;
  if (cloudPushTimer) clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => {
    cloudPushTimer = null;
    runCloudSync(true);
  }, 150);
}

function showToast(message, undoFn = null, duration = 3600) {
  if (ui.toastTimer) clearTimeout(ui.toastTimer);
  ui.lastUndo = undoFn;
  toastWrap.innerHTML = `
    <div class="toast show" role="status">
      <span>${esc(message)}</span>
      ${undoFn ? `<button type="button" class="toast-undo" data-action="toast-undo">Undo</button>` : ''}
    </div>
  `;
  ui.toastTimer = setTimeout(() => {
    const t = toastWrap.querySelector('.toast');
    if (t) t.classList.remove('show');
    ui.lastUndo = null;
    setTimeout(() => { toastWrap.innerHTML = ''; }, 240);
  }, duration);
}

if (window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    if (state.theme === 'auto') applyTheme('auto');
  };
  if (mq.addEventListener) mq.addEventListener('change', onChange);
  else if (mq.addListener) mq.addListener(onChange);
}

window.addEventListener('offline', () => {
  ui.syncStatus = 'offline';
  render();
});
window.addEventListener('online', () => {
  if (isSyncConfigured(syncCfg)) runCloudSync(true);
});

// ============================================================================
// Navigation & Shared Header
// ============================================================================

function syncDock() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const active = btn.dataset.tab === ui.tab;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  if (fabAdd) {
    if (ui.tab === 'today') {
      fabAdd.innerHTML = icon('scan', 22);
      fabAdd.setAttribute('aria-label', 'Scan and pay via UPI');
    } else {
      fabAdd.innerHTML = icon('plus', 24);
      fabAdd.setAttribute('aria-label', 'Quick log expense');
    }
  }
}

function renderHeader(title, subtitleHtml = '') {
  const configured = isSyncConfigured(syncCfg);
  const dotCls = configured ? syncDotClass() : 'is-local';
  const shortMonth = formatMonthLabel(state.activeMonth).replace(/\s+\d{4}$/, '');
  return `
    <header class="topbar">
      <div class="topbar-left">
        <h1 class="topbar-title">${esc(title)}</h1>
        ${subtitleHtml ? `<div class="topbar-sub">${subtitleHtml}</div>` : ''}
      </div>
      <div class="topbar-actions">
        <button type="button" class="month-picker-btn" data-action="open-month-sheet" aria-label="Select month">
          <span>${esc(shortMonth)}</span>${icon('chevron-down', 14)}
        </button>
        ${renderPrivacyButton()}
        <button type="button" class="icon-btn-44" data-action="open-settings-sheet" aria-label="Settings and offline sync">
          ${icon('sliders', 18)}
          <span class="sync-dot ${dotCls}" aria-hidden="true"></span>
        </button>
      </div>
    </header>
  `;
}

// ============================================================================
// Tab 1 — Today (Routine Hero + Keypad w/ Slider & Tags + Compact Mini-Log)
// ============================================================================

function getActiveKeypadSection() {
  return KEYPAD_SECTIONS.find((s) => s.id === ui.kpSection) || KEYPAD_SECTIONS[0];
}

function renderZenTopbar() {
  const configured = isSyncConfigured(syncCfg);
  const dotCls = configured ? syncDotClass() : 'is-local';
  return `
    <header class="zen-topbar">
      <button type="button" class="month-picker-btn" data-action="open-month-sheet" aria-label="Select month">
        <span>${esc(formatMonthLabel(state.activeMonth))}</span>${icon('chevron-down', 15)}
      </button>
      <div class="zen-top-actions">
        ${renderPrivacyButton()}
        <button type="button" class="icon-btn-44" data-action="open-settings-sheet" aria-label="Settings and offline sync">
          ${icon('sliders', 18)}
          <span class="sync-dot ${dotCls}" aria-hidden="true"></span>
        </button>
      </div>
    </header>
  `;
}

const KP_TAB_LABELS = {
  nightmess: 'Night Mess',
  nescafe: 'Nescafe',
  sda: 'SDA',
  commute: 'Auto / Yulu',
  parties: 'Party',
  essentials: 'Essentials',
  subs: 'Subs',
};

function getPadNoteHint(section, amt) {
  if (ui.kpTrayParts.length > 1) return ui.kpTrayParts.map((p) => `₹${p}`).join(' + ');
  if (ui.kpUnsorted) return 'Unsorted · goes to Nightly Sort Queue';
  return '';
}

function getPadLogLabel(section, amt) {
  const catLabel = KP_TAB_LABELS[section.id] || section.label;
  return amt > 0 ? `Log ${formatINR(amt)} · ${catLabel}` : `Log Expense · ${catLabel}`;
}

function renderKeypadCard(metrics) {
  const section = getActiveKeypadSection();

  const tabsHtml = KEYPAD_SECTIONS.map((sec) => `
    <button type="button" class="v10-cat-chip${sec.id === section.id ? ' active' : ''}" data-action="kp-tab" data-section="${esc(sec.id)}" role="tab" aria-selected="${sec.id === section.id}">${esc(KP_TAB_LABELS[sec.id] || sec.label)}</button>
  `).join('');

  const amt = ui.kpTrayTotal;
  const noteHint = getPadNoteHint(section, amt);

  const yuluStrip = section.id === 'commute'
    ? `
      <div class="yulu-strip">
        <div>
          <div class="yulu-bal">Yulu Wallet · <span class="privacy-val">${esc(formatINR(metrics.yuluBalance))}</span></div>
          <div class="yulu-sub">${Math.round(state.yuluWallet?.ridesLogged || 0)} rides logged · no double-count</div>
        </div>
        <div class="yulu-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="yulu-topup" data-amount="500">+₹500</button>
          <button type="button" class="btn btn-primary btn-sm" data-action="yulu-ride" data-fare="20">−₹20</button>
        </div>
      </div>
    `
    : '';

  const gridClass = section.items.length >= 6 ? 'kp-grid cols-3' : 'kp-grid';
  const itemsHtml = section.items.length
    ? `
      <div class="${gridClass}">
        ${section.items.map((item) => {
          const priceLabel = item.yuluRide ? `−${formatINR(item.amount)}` : formatINR(item.amount);
          return `
            <button type="button" class="kp-btn" data-action="kp-item" data-section="${esc(section.id)}" data-item="${esc(item.id)}">
              <span class="kp-btn-label">${esc(item.label)}</span>
              <span class="kp-btn-price">${esc(priceLabel)}</span>
            </button>
          `;
        }).join('')}
      </div>
    `
    : '';

  const sliderVal = Math.min(1500, Math.max(0, amt));
  const moreDrawerHtml = `
    <div class="zen-more-drawer${ui.zenMoreOpen ? ' open' : ''}">
      ${yuluStrip}
      ${itemsHtml}
      <div class="stack-sm" style="gap:6px;">
        <div class="kp-slider-head">
          <span>Quick slider</span>
          <span class="kp-slider-val privacy-val" id="kp-slider-val">${esc(formatINR(sliderVal))}</span>
        </div>
        <input id="kp-amt-slider" type="range" min="0" max="1500" step="10" class="kp-slider" value="${esc(sliderVal)}" aria-label="Slide to pick amount">
      </div>
      <div class="kp-tag-row" style="margin-top:0;">
        <input id="kp-custom-tag" type="text" class="kp-tag-input" placeholder="Merchant, #tag or note…" value="${esc(ui.kpCustomTag)}" autocomplete="off" aria-label="Optional tag or note">
        <button type="button" class="kp-unsorted-pill${ui.kpUnsorted ? ' active' : ''}" data-action="kp-toggle-unsorted" aria-pressed="${ui.kpUnsorted}">
          ${ui.kpUnsorted ? icon('inbox', 12) : ''}<span>${ui.kpUnsorted ? 'Unsorted' : 'Dump?'}</span>
        </button>
      </div>
    </div>
  `;

  return `
    <div class="zen-pad v10-pad" aria-label="Quick-log action pad">
      <div class="v10-cat-bar-wrap">
        <div class="v10-cat-bar" role="tablist" aria-label="Keypad categories">${tabsHtml}</div>
      </div>
      <div class="v10-amt-well">
        <div class="v10-amt-group">
          <span class="v10-amt-prefix">₹</span>
          <input id="zen-pad-inline-input" class="v10-amt-input" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="0" value="${amt > 0 ? esc(amt) : ''}" aria-label="Amount in rupees">
        </div>
        <span id="zen-pad-clear-wrap">${amt > 0 ? `<button type="button" class="v10-clear-pill" data-action="kp-tray-clear" aria-label="Clear amount">Clear</button>` : ''}</span>
      </div>
      <div class="v10-pad-hint${noteHint ? '' : ' hidden'}" id="zen-pad-note">${esc(noteHint)}</div>
      <div class="v10-quick-keys" role="group" aria-label="Stackable amount brackets">
        <button type="button" class="v10-quick-key" data-action="kp-bracket" data-amount="50">+₹50</button>
        <button type="button" class="v10-quick-key" data-action="kp-bracket" data-amount="20">+₹20</button>
        <button type="button" class="v10-quick-key" data-action="kp-bracket" data-amount="10">+₹10</button>
      </div>
      <button type="button" class="v10-more-toggle" data-action="zen-toggle-more" aria-expanded="${ui.zenMoreOpen}">
        <span class="v10-more-toggle-left">${icon('plus', 15)}<span>More · Presets, slider, tag</span></span>
        ${icon(ui.zenMoreOpen ? 'chevron-up' : 'chevron-down', 15)}
      </button>
      ${moreDrawerHtml}
      <button type="button" class="v10-cta-log" id="zen-cta-log-btn" data-action="kp-tray-log">${esc(getPadLogLabel(section, amt))}</button>
    </div>
  `;
}

function renderMiniLogCard(metrics) {
  const unsortedList = metrics.unsortedTxs || [];
  const unsortedCount = unsortedList.length;
  const todayList = (metrics.todayTxs || []).slice(0, 3);
  const todayUnsortedCount = (metrics.todayTxs || []).filter((t) => t.unsorted).length;
  const todaySum = (metrics.todayTxs || []).reduce((s, t) => s + getNetAmount(t), 0);
  const unsortedLabel = todayUnsortedCount > 0
    ? `${todayUnsortedCount} Unsorted today · ${unsortedCount} total`
    : `${unsortedCount} Unsorted`;

  const rowsHtml = todayList.length
    ? todayList.map((tx) => {
        const netAmt = getNetAmount(tx);
        const refAmt = getRefundedTotal(tx);
        const bucketName = BUCKET_MAP[tx.bucketId]?.shortName || tx.bucketId;
        return `
          <button type="button" class="v10-tx-row" data-action="edit-tx" data-id="${esc(tx.id)}">
            <span class="v10-tx-left">
              <span class="v10-tx-icon" aria-hidden="true">${icon(bucketIconName(tx.bucketId), 16)}</span>
              <span class="v10-tx-meta">
                <span class="v10-tx-name">
                  <span style="overflow:hidden;text-overflow:ellipsis;">${esc(tx.note)}</span>
                  ${tx.unsorted ? `<span class="dup-badge">Unsorted</span>` : ''}
                  ${refAmt > 0 ? `<span class="refund-badge privacy-val">${icon('corner-down-left', 10)}${esc(formatINR(refAmt))}</span>` : ''}
                </span>
                <span class="v10-tx-sub">${esc(bucketName)}</span>
              </span>
            </span>
            <span class="v10-tx-amt privacy-val">${esc(formatINR(netAmt))}</span>
          </button>
        `;
      }).join('')
    : `<div class="muted" style="font-size:12.5px;padding:8px 0;border-top:1px solid var(--border);">Nothing logged today yet.</div>`;

  return `
    <section class="v10-pulse-card" aria-label="Today's activity">
      <div class="v10-pulse-header">
        <span class="v10-pulse-title">Today · <span class="privacy-val">${esc(formatINR(todaySum))}</span></span>
        ${unsortedCount > 0
          ? `<button type="button" class="v10-unsorted-link" data-action="goto-triage"><span>${esc(unsortedLabel)}</span>${icon('arrow-right', 13)}</button>`
          : `<button type="button" class="muted row" style="gap:3px;font-size:12px;font-weight:600;border:0;background:transparent;cursor:pointer;" data-action="goto-log">Full Log ${icon('arrow-right', 13)}</button>`}
      </div>
      <div class="v10-tx-list">${rowsHtml}</div>
    </section>
  `;
}

function getOrderedCampusStores() {
  const stores = Array.isArray(state.stores) ? [...state.stores] : [];
  return stores.sort((a, b) => {
    const aReady = (a.upiUriRaw || a.vpa) ? 1 : 0;
    const bReady = (b.upiUriRaw || b.vpa) ? 1 : 0;
    if (aReady !== bReady) return bReady - aReady;
    const tc = (b.tapCount || 0) - (a.tapCount || 0);
    if (tc !== 0) return tc;
    const lu = String(b.lastUsedAt || '').localeCompare(String(a.lastUsedAt || ''));
    if (lu !== 0) return lu;
    return 0;
  });
}

function renderCampusStoresCard() {
  const ordered = getOrderedCampusStores();
  const visible = ordered.slice(0, 6);
  const readyCount = ordered.filter((s) => Boolean(s.upiUriRaw || s.vpa)).length;
  const preferredLabel = getPayAppLabel(getPreferredPayApp());

  const tilesHtml = visible.length
    ? visible.map((store) => {
        const isReady = Boolean(store.upiUriRaw || store.vpa);
        const catLabel = BUCKET_MAP[store.category]?.shortName || store.category || 'Campus';
        const isSigned = hasSignedQrParam(store.upiUriRaw || '');
        const subRight = isReady ? (isSigned ? 'Signed' : preferredLabel) : 'Add QR';
        return `
          <button type="button" class="campus-store-tile${isReady ? ' is-ready' : ''}" data-action="store-quick-pay" data-id="${esc(store.id)}">
            <div class="campus-store-tile-top">
              <span class="campus-store-tile-name">${esc(store.name)}</span>
              <span class="store-ready-dot${isReady ? ' is-ready' : ''}" aria-hidden="true"></span>
            </div>
            <div class="campus-store-tile-meta">
              <span>${esc(catLabel)}</span>
              <span>·</span>
              <span class="${isReady ? 'campus-store-tile-badge' : ''}">${esc(subRight)}</span>
            </div>
          </button>
        `;
      }).join('')
    : `<div class="muted" style="font-size:12px;grid-column:1 / -1;">No campus stores yet — tap <strong>Manage</strong> to upload a QR photo or load the IITD preset.</div>`;

  return `
    <section class="campus-stores-card" aria-label="Campus Store QR Directory">
      <div class="campus-stores-head">
        <div style="min-width:0;">
          <div class="eyebrow" style="white-space:nowrap;">STORES · ${readyCount}/${ordered.length} READY</div>
        </div>
        <div class="campus-stores-actions">
          <button type="button" class="campus-stores-link" data-action="open-sms-setup">${icon('zap', 12)} SMS Setup</button>
          <button type="button" class="campus-stores-link" data-action="open-store-directory">${icon('qr', 12)} Manage</button>
        </div>
      </div>
      <div class="campus-store-grid">${tilesHtml}</div>
    </section>
  `;
}

function renderPendingBanner() {
  const pending = state.pendingPayment;
  if (!pending) return '';

  const storeName = pending.storeName || pending.payeeName || 'Shop';
  const catLabel = BUCKET_MAP[pending.category || pending.bucketId]?.shortName || pending.category || pending.bucketId || 'Campus';
  const appLabel = pending.app || 'GPay';
  const active = isPendingPaymentActive(pending, Date.now(), PENDING_PAYMENT_TTL_MS);

  if (Number(pending.amount) > 0 && pending.status !== 'awaiting_sms') {
    return `
      <div class="pending-pay-card" role="status">
        <div class="pending-pay-top">
          <div style="min-width:0;">
            <div class="pending-pay-title">Paid ${esc(formatINR(pending.amount))} to ${esc(storeName)} via ${esc(appLabel)}?</div>
            <div class="pending-pay-sub">${esc(catLabel)}${pending.note ? ` · ${esc(pending.note)}` : ''}${(pending.tags || []).length ? ` · ${esc(pending.tags.join(' '))}` : ''}</div>
          </div>
          <span class="status-pill is-sage">Pending</span>
        </div>
        <div class="pending-pay-actions">
          <button type="button" class="btn btn-primary btn-sm" data-action="pending-confirm">${icon('check', 14)} Confirm &amp; Log</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="pending-dismiss">Dismiss</button>
        </div>
      </div>
    `;
  }

  if (!active) {
    return `
      <div class="pending-pay-card is-expired" role="status">
        <div class="pending-pay-top">
          <div style="min-width:0;">
            <div class="pending-pay-title">Pending intent expired · ${esc(storeName)}</div>
            <div class="pending-pay-sub">Next bank debit SMS will log as <strong>Unsorted</strong> for 1-tap triage.</div>
          </div>
          <span class="status-pill is-terracotta">Expired</span>
        </div>
        <div class="pending-pay-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="open-sms-setup">${icon('file-text', 13)} Paste SMS</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="pending-dismiss">Dismiss</button>
        </div>
      </div>
    `;
  }

  const effectiveTtl = Number.isFinite(Number(pending.ttlMs)) && Number(pending.ttlMs) > 0
    ? Number(pending.ttlMs)
    : PENDING_PAYMENT_TTL_MS;
  const minsLeft = Math.max(1, Math.ceil((effectiveTtl - (Date.now() - Number(pending.createdAt || Date.now()))) / 60000));
  return `
    <div class="pending-pay-card is-awaiting" role="status">
      <div class="pending-pay-top">
        <div style="min-width:0;">
          <div class="pending-pay-title">Awaiting ${esc(appLabel)} SMS · ${esc(storeName)}</div>
          <div class="pending-pay-sub">${esc(catLabel)} · Enter exact ₹ inside ${esc(appLabel)} · ${minsLeft}m left</div>
        </div>
        <span class="status-pill is-sage">Awaiting SMS</span>
      </div>
      <div class="pending-pay-actions">
        <button type="button" class="btn btn-primary btn-sm" data-action="open-sms-setup">${icon('zap', 13)} Paste SMS</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="pending-manual-toggle">Log ₹</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="pending-dismiss">Dismiss</button>
      </div>
      ${ui.pendingManualOpen ? `
        <div class="pending-manual-amt-row">
          <input id="pending-manual-amt" type="number" inputmode="numeric" min="1" step="1" class="input num" placeholder="Enter exact ₹ paid" aria-label="Exact amount paid">
          <button type="button" class="btn btn-primary btn-sm" data-action="pending-confirm-manual">Save</button>
        </div>
      ` : ''}
    </div>
  `;
}

function renderToday(metrics) {
  const rs = metrics.routineSummary;
  const exactVal = Number.isFinite(metrics.safeToSpendExact) ? metrics.safeToSpendExact : metrics.safeToSpendToday;
  const dailyBudget = Number.isFinite(metrics.dailyBudgetToday) ? metrics.dailyBudgetToday : exactVal;
  const todayRoutine = Number.isFinite(metrics.todayRoutineSpent) ? metrics.todayRoutineSpent : 0;
  const overBy = Math.max(0, Number(metrics.overTodayBy) || 0);
  const safeInt = Math.round(metrics.safeToSpendToday).toLocaleString('en-IN');
  const safeTone = (overBy > 0 || metrics.dailyRoutineRemaining < 0) ? 'terracotta' : '';
  const todaySubHtml = overBy > 0
    ? `<div class="zen-today-sub is-over"><span class="privacy-val">${esc(formatINR(overBy))}</span> over today's <span class="privacy-val">${esc(formatINR(dailyBudget))}</span> budget</div>`
    : `<div class="zen-today-sub"><span class="privacy-val">${esc(formatINR(todayRoutine))}</span> of <span class="privacy-val">${esc(formatINR(dailyBudget))}</span> daily budget</div>`;
  const weekly = metrics.weeklyCampus;
  const weeklyTone = weekly.status === 'over' ? 'is-terracotta' : weekly.status === 'watch' ? 'is-amber' : 'is-sage';
  const latestPace = (metrics.pacingSeries || []).slice(-1)[0];
  const paceStatus = overBy > 0
    ? 'terracotta'
    : latestPace && latestPace.ideal > 0
      ? (latestPace.actual > latestPace.ideal * 1.05 ? 'terracotta' : latestPace.actual > latestPace.ideal * 0.9 ? 'amber' : 'sage')
      : 'sage';
  const weeklyLabel = weekly.status === 'over' ? 'Over pace' : weekly.status === 'watch' ? 'Watch pace' : 'On pace';
  const weeklySub = weekly.remaining >= 0
    ? `<span class="privacy-val">${esc(formatINR(weekly.remaining))}</span> buffer left this week`
    : `<span class="privacy-val">${esc(formatINR(Math.abs(weekly.remaining)))}</span> over weekly pace`;

  const rfRows = RING_FENCE_IDS.map((id) => {
    const bucket = BUCKET_MAP[id];
    const isProteinParents = id === 'protein' && metrics.parentsCoverProtein;
    const checked = isProteinParents ? true : Boolean(metrics.ringFenceState[id]);
    const cap = metrics.caps[id] || 0;
    const subText = isProteinParents
      ? 'Covered by parents · shifted 60/40 to Wishlist & Buffer'
      : id === 'protein'
        ? 'Gym & fuel checklist'
        : id === 'wishlist'
          ? (checked ? 'Auto-credited to Wishlist Pool' : 'Tap to lock into Wishlist Pool')
          : (checked ? 'Auto-credited to Buffer' : 'Tap to lock into Buffer');
    return `
      <button type="button" class="check-row${checked ? ' is-checked' : ''}" data-action="toggle-rf" data-bucket="${esc(id)}" aria-pressed="${checked}"${isProteinParents ? ' disabled' : ''}>
        <span class="check-box${checked ? ' checked' : ''}">${checked ? icon('check', 14) : ''}</span>
        <span class="check-info">
          <span class="check-title">${esc(bucket.shortName)}</span>
          <span class="check-sub">${esc(subText)}</span>
        </span>
        <span class="check-amount privacy-val">${isProteinParents ? '₹0 (Parents)' : esc(formatINR(cap))}</span>
      </button>
    `;
  }).join('');

  const rfCount = RING_FENCE_IDS.filter((id) => (id === 'protein' && metrics.parentsCoverProtein) || Boolean(metrics.ringFenceState[id])).length;
  const rfPct = clampPct((rfCount / 3) * 100);
  const party = metrics.partyPot;
  const partyTone = progressTone(party.pct, party.over);
  const nightsText = party.remaining < 0
    ? `<span class="privacy-val">${esc(formatINR(Math.abs(party.remaining)))}</span> over pot`
    : `~${party.nightsLeft} Delhi ${party.nightsLeft === 1 ? 'night' : 'nights'} left`;

  const pendingBanner = renderPendingBanner();

  const sampleFooter = state.isSampleData
    ? `<button type="button" class="zen-footer-note" data-action="start-fresh">Sample IITD data · Start fresh ₹0</button>`
    : '';

  const monthShort = formatMonthLabel(state.activeMonth).replace(/\s+\d{4}$/, '');
  const nowDay = state.activeMonth === todayISO().slice(0, 7) ? new Date().getDate() : metrics.daysInMonth;
  const pacePillLabel = paceStatus === 'terracotta' ? 'Over pace' : paceStatus === 'amber' ? 'Watch pace' : 'On pace';
  const rateLine = overBy > 0
    ? `+${formatINR(overBy)} over`
    : `${formatINR(todayRoutine)} / ${formatINR(dailyBudget)}`;
  const daysLeftText = `${metrics.daysRemaining} ${metrics.daysRemaining === 1 ? 'day' : 'days'} left`;

  return `
    <section class="view active" data-view="today" style="gap:14px;">
      ${renderZenTopbar()}
      ${pendingBanner}

      <section class="v10-hero-card" aria-label="Safe to spend">
        <div class="v10-hero-top">
          <span class="eyebrow">SAFE TO SPEND · ${esc(monthShort.toUpperCase())}</span>
          <span class="v10-pace-pill is-${paceStatus}">
            <span class="v10-pace-dot" aria-hidden="true"></span>${esc(pacePillLabel)}
          </span>
        </div>

        <div class="v10-hero-amount-row">
          <div class="v10-hero-int privacy-val ${safeTone}">₹${esc(safeInt)}</div>
          <div class="v10-hero-rate-col">
            <span class="v10-hero-rate privacy-val ${overBy > 0 ? 'terracotta' : ''}">${esc(rateLine)}</span>
            <span class="v10-hero-days">${esc(daysLeftText)}</span>
          </div>
        </div>

        ${renderHeroPacingCurve(metrics.pacingSeries, paceStatus, {
          startLabel: `${monthShort} 1`,
          midLabel: `${monthShort} ${nowDay}`,
          midSpentHtml: esc(formatINR(metrics.totalSpent)),
          endLabel: `${monthShort} ${metrics.daysInMonth}`,
        })}

        <button type="button" class="v10-hero-whisper" data-action="zen-toggle-routines" aria-expanded="${ui.zenRoutinesOpen}">
          <span>Campus <span class="privacy-val">${esc(formatINR(rs.campusMess.remaining))}</span> · SDA <span class="privacy-val">${esc(formatINR(rs.sdaFood.remaining))}</span> · Party ~${esc(rs.partyRoutine.nightsLeft)} ${rs.partyRoutine.nightsLeft === 1 ? 'night' : 'nights'}</span>
          ${icon(ui.zenRoutinesOpen ? 'chevron-up' : 'chevron-down', 14)}
        </button>

        <div class="zen-routines-drawer${ui.zenRoutinesOpen ? ' open' : ''}">
          <div class="routine-grid">
            <div class="routine-tile">
              <span class="routine-name">${esc(rs.campusMess.label)}</span>
              <span class="routine-rem privacy-val ${rs.campusMess.remaining < 0 ? 'terracotta' : ''}">${esc(formatINR(rs.campusMess.remaining))}</span>
              <span class="routine-sub"><span class="privacy-val">${esc(formatINR(Math.max(0, rs.campusMess.perDay)))}</span>/day left</span>
            </div>
            <div class="routine-tile">
              <span class="routine-name">${esc(rs.sdaFood.label)}</span>
              <span class="routine-rem privacy-val ${rs.sdaFood.remaining < 0 ? 'terracotta' : ''}">${esc(formatINR(rs.sdaFood.remaining))}</span>
              <span class="routine-sub"><span class="privacy-val">${esc(formatINR(Math.max(0, rs.sdaFood.perDay)))}</span>/day left</span>
            </div>
            <div class="routine-tile">
              <span class="routine-name">${esc(rs.partyRoutine.label)}</span>
              <span class="routine-rem privacy-val ${rs.partyRoutine.remaining < 0 ? 'terracotta' : ''}">${esc(formatINR(rs.partyRoutine.remaining))}</span>
              <span class="routine-sub">~${esc(rs.partyRoutine.nightsLeft)} Delhi nights</span>
            </div>
            <div class="routine-tile">
              <span class="routine-name">Auto &amp; Other</span>
              <span class="routine-rem privacy-val ${rs.dailyOther.remaining < 0 ? 'terracotta' : ''}">${esc(formatINR(rs.dailyOther.remaining))}</span>
              <span class="routine-sub"><span class="privacy-val">${esc(formatINR(Math.max(0, rs.dailyOther.perDay)))}</span>/day left</span>
            </div>
          </div>
          <div class="grid-3">
            <div class="kpi-tile">
              <span class="kpi-label">Remaining</span>
              <span class="kpi-val privacy-val ${metrics.totalRemaining < 0 ? 'terracotta' : ''}">${esc(formatINR(metrics.totalRemaining))}</span>
            </div>
            <div class="kpi-tile">
              <span class="kpi-label">Surplus</span>
              <span class="kpi-val privacy-val ${metrics.projectedMonthEndSurplus < 0 ? 'terracotta' : 'sage'}">${esc(formatINR(metrics.projectedMonthEndSurplus))}</span>
            </div>
            <div class="kpi-tile">
              <span class="kpi-label">Save Rate</span>
              <span class="kpi-val">${esc(metrics.savingsRate)}%</span>
            </div>
          </div>
          <div class="muted num" style="font-size:11px;text-align:center;margin-top:8px;line-height:1.4;">
            Today's <strong class="privacy-val">${esc(formatINR(dailyBudget))}</strong>/day budget locks at midnight · tomorrow auto-rebalances · Party Pot tracked separately${metrics.unloggedSubsTotal > 0 ? `<br>Includes <span class="privacy-val">${esc(formatINR(metrics.unloggedSubsTotal))}</span> unlogged subscriptions reserved` : ''}
          </div>
        </div>
      </section>

      ${renderKeypadCard(metrics)}

      ${renderCampusStoresCard()}

      ${renderMiniLogCard(metrics)}

      <div class="zen-pulse-card">
        <button type="button" class="zen-pulse-head" data-action="zen-toggle-pulse" aria-expanded="${ui.zenPulseOpen}">
          <span class="num">Month Pulse · ${esc(weeklyLabel)} · ${rfCount}/3 locked</span>
          ${icon(ui.zenPulseOpen ? 'chevron-up' : 'chevron-down', 15)}
        </button>
        <div class="zen-pulse-body${ui.zenPulseOpen ? ' open' : ''}">
          <div>
            <div class="row-between mb-8">
              <span style="font-size:13px;font-weight:600;">Weekly Campus Pace</span>
              <span class="status-pill ${weeklyTone}">${esc(weeklyLabel)}</span>
            </div>
            <div class="row-between mb-8">
              <span class="num" style="font-size:13px;font-weight:650;"><span class="privacy-val">${esc(formatINR(weekly.spent))}</span> <span class="muted" style="font-weight:500;">/ <span class="privacy-val">${esc(formatINR(weekly.target))}</span></span></span>
              <span class="muted" style="font-size:11.5px;">${weeklySub}</span>
            </div>
            <div class="progress-track thin">
              <div class="progress-fill ${weeklyTone}" style="width:${clampPct(weekly.pct)}%;"></div>
            </div>
          </div>

          <div class="divider" style="margin:4px 0;"></div>

          <div>
            <div class="row-between mb-8">
              <span style="font-size:13px;font-weight:600;">1st-of-Month Ring-Fence</span>
              <span class="muted num" style="font-size:11.5px;"><span class="privacy-val">${esc(formatINR(metrics.ringFenceTotal))}</span> · ${rfCount}/3</span>
            </div>
            <div class="progress-track thin mb-8">
              <div class="progress-fill is-sage" style="width:${rfPct}%;"></div>
            </div>
            <div>${rfRows}</div>
          </div>

          <div class="divider" style="margin:4px 0;"></div>

          <div>
            <div class="row-between mb-8">
              <span style="font-size:13px;font-weight:600;">Party-Night Pot</span>
              <span class="status-pill ${party.over ? 'is-terracotta' : 'is-neutral'} num">${nightsText}</span>
            </div>
            <div class="row-between mb-8">
              <span class="num" style="font-size:13px;font-weight:650;"><span class="privacy-val">${esc(formatINR(Math.max(0, party.remaining)))}</span> left</span>
              <span class="muted num" style="font-size:11.5px;"><span class="privacy-val">${esc(formatINR(party.spent))}</span> / <span class="privacy-val">${esc(formatINR(party.cap))}</span></span>
            </div>
            <div class="progress-track thin">
              <div class="progress-fill ${partyTone}" style="width:${clampPct(party.pct)}%;"></div>
            </div>
          </div>
        </div>
      </div>

      ${sampleFooter}
    </section>
  `;
}

// ============================================================================
// Tab 2 — Insights (Color Legend + 10 Buckets + Tag Leaks + Charts)
// ============================================================================

function computeDynamicInsight(metrics) {
  const topTag = metrics.tagBreakdown[0];
  const nm = metrics.tagBreakdown.find((t) => t.tag === '#night-mess');
  const swiggy = metrics.tagBreakdown.find((t) => t.tag === '#swiggy' || t.tag === '#zomato');
  const wishlistLeft = state.wishlistItems
    .filter((w) => !w.bought)
    .map((w) => ({ name: w.name, left: Math.max(0, w.target - w.allocated) }))
    .filter((w) => w.left > 0)
    .sort((a, b) => a.left - b.left)[0];

  if (swiggy && swiggy.spent >= 250) {
    const monthly = Math.round(swiggy.spent * 0.5);
    return `Cutting half your <strong>${esc(swiggy.tag)}</strong> orders frees <strong class="privacy-val">${esc(formatINR(monthly))}/mo</strong>${wishlistLeft ? ` toward ${esc(wishlistLeft.name)}.` : ' for Wishlist rollover.'}`;
  }
  if (nm && nm.count >= 2) {
    const saved = 100 * 4;
    return `Trimming <span class="privacy-val">₹100/wk</span> on <strong>#night-mess</strong> saves <strong class="privacy-val">${esc(formatINR(saved))}/mo</strong>${wishlistLeft ? ` toward ${esc(wishlistLeft.name)}.` : ' for Wishlist rollover.'}`;
  }
  if (metrics.weeklyCampus.over) {
    const over = metrics.weeklyCampus.spent - metrics.weeklyCampus.target;
    return `Campus spend is <strong class="privacy-val">${esc(formatINR(over))}</strong> over weekly target. Swapping SDA coffee (₹80) for Nescafe (₹20) saves ₹60 a cup.`;
  }
  if (topTag) {
    return `Top tag this month is <strong>${esc(topTag.tag)}</strong> at <strong class="privacy-val">${esc(formatINR(topTag.spent))}</strong> (${topTag.count}×). Tap it above to review entries.`;
  }
  return `Use the Quick-Log Keypad or Sync UPI to unlock live pace alerts and tag leak insights.`;
}

function renderInsights(metrics) {
  const dailyBars = metrics.dailyBars;
  let dayIdx = ui.activeDayIdx;
  if (dayIdx < 0 || dayIdx >= dailyBars.length) {
    const tIdx = dailyBars.findIndex((d) => d.isToday);
    dayIdx = tIdx >= 0 ? tIdx : dailyBars.length - 1;
  }
  const activeDay = dailyBars[dayIdx] || { label: '', dayNum: '', spent: 0, discretionarySpent: 0 };

  const currentDom = new Date().getDate();
  const isCurrentMonth = state.activeMonth === todayISO().slice(0, 7);
  const autoWeekIdx = isCurrentMonth ? Math.min(3, Math.floor((currentDom - 1) / 7)) : 3;
  const weekIdx = ui.activeWeekIdx >= 0 && ui.activeWeekIdx < metrics.weeklyBars.length ? ui.activeWeekIdx : autoWeekIdx;
  const chartWeekly = metrics.weeklyBars.map((w, idx) => ({
    ...w,
    spent: w.campusSpent,
    isCurrent: idx === weekIdx,
  }));
  const activeWeek = metrics.weeklyBars[weekIdx] || { label: 'W1', range: '', campusSpent: 0, spent: 0, target: metrics.weeklyCampus.target };

  const chartSvg = ui.chartMode === 'daily'
    ? renderDailySpendChart(dailyBars, metrics.dailySafeGuide, dayIdx)
    : renderWeeklySpendChart(chartWeekly, metrics.weeklyCampus.target);

  const tooltipHtml = ui.chartMode === 'daily'
    ? `<span><strong>${esc(activeDay.label)} ${esc(activeDay.dayNum)}</strong> · Total <span class="privacy-val">${esc(formatINR(activeDay.spent))}</span></span><span class="${activeDay.spent > metrics.dailySafeGuide ? 'terracotta' : 'sage'}"><strong class="privacy-val">${esc(formatINR(activeDay.discretionarySpent))}</strong> flex</span>`
    : `<span><strong>${esc(activeWeek.label)} (${esc(activeWeek.range)})</strong> · Campus <span class="privacy-val">${esc(formatINR(activeWeek.campusSpent))}</span></span><span>Target <strong class="privacy-val">${esc(formatINR(activeWeek.target))}</strong></span>`;

  const bucketStatsForBar = metrics.bucketStats.map((b) => ({
    ...b,
    color: barColorForBucket(b.id),
  }));

  const activeTotalSpent = metrics.totalSpent || 0;
  const catLegendHtml = bucketStatsForBar
    .filter((b) => b.spent > 0)
    .map((b) => {
      const share = activeTotalSpent > 0 ? Math.round((b.spent / activeTotalSpent) * 100) : 0;
      return `
        <span class="cat-legend-item">
          <span class="cat-dot" style="background:${esc(b.color)};"></span>
          <span>${esc(b.shortName)} ${share}%</span>
        </span>
      `;
    }).join('');

  const bucketRows = metrics.bucketStats.map((b) => {
    const tone = progressTone(b.pct, b.over);
    const remText = b.cap === 0 && b.id === 'protein' && metrics.parentsCoverProtein
      ? 'Parents cover'
      : b.remaining >= 0
        ? `${formatINR(b.remaining)} left`
        : `${formatINR(Math.abs(b.remaining))} over`;
    return `
      <button type="button" class="bucket-row" data-action="filter-bucket-go" data-bucket="${esc(b.id)}">
        <span class="bucket-icon">${icon(bucketIconName(b.id), 17)}</span>
        <span class="bucket-main">
          <span class="bucket-top">
            <span class="bucket-name">${esc(b.shortName)}</span>
            <span class="bucket-nums privacy-val">${esc(formatINR(b.spent))} <span class="muted" style="font-weight:500;">/ ${esc(formatINR(b.cap))}</span></span>
          </span>
          <span class="progress-track thin">
            <span class="progress-fill ${tone}" style="width:${clampPct(b.pct)}%;"></span>
          </span>
          <span class="bucket-meta">
            <span>${b.count} ${b.count === 1 ? 'entry' : 'entries'}</span>
            <span class="${b.over && !(b.id === 'protein' && metrics.parentsCoverProtein) ? 'terracotta' : ''}">${esc(remText)}</span>
          </span>
        </span>
      </button>
    `;
  }).join('');

  const sankey = metrics.sankeyFlow || { totalInflow: metrics.allowance, nodes: [] };
  const activeNode = (sankey.nodes || []).find((n) => n.id === ui.activeSankeyNode) || null;
  const sankeyDetailHtml = activeNode
    ? `<span><strong>${esc(activeNode.label)}</strong> · ${Math.round(Number(activeNode.pct) || 0)}% of allowance</span><strong class="privacy-val">${esc(formatINR(activeNode.amount))}</strong>`
    : `<span>Tap any ribbon to spotlight flow</span><span class="num">${metrics.totalRefunded > 0 ? `Refunded <strong class="sage privacy-val">${esc(formatINR(metrics.totalRefunded))}</strong>` : `<span class="privacy-val">${esc(formatINR(sankey.totalInflow))}</span> total`}</span>`;

  return `
    <section class="view active" data-view="insights">
      ${renderHeader('Insights', `<span class="privacy-val">${esc(formatINR(metrics.totalSpent))}</span> net spent this month`)}

      <div class="sankey-card">
        <div class="card-header" style="margin-bottom:0;">
          <div>
            <div class="card-title">Monthly Money Flow</div>
            <div class="muted" style="font-size:12px;">Where your allowance flows this month</div>
          </div>
          <span class="eyebrow num privacy-val">${esc(formatINR(sankey.totalInflow))}</span>
        </div>
        ${renderCashFlowSankey(sankey, ui.activeSankeyNode, Boolean(state.privacyMode))}
        <div class="sankey-detail">${sankeyDetailHtml}</div>
      </div>

      <div class="card">
        <div class="card-header" style="margin-bottom:10px;">
          <div>
            <div class="card-title">${ui.chartMode === 'daily' ? '7-Day Spend' : 'Weekly Campus Pace'}</div>
            <div class="muted" style="font-size:12px;">${ui.chartMode === 'daily' ? 'Tap any bar to inspect the day' : 'Daily routines vs weekly campus target'}</div>
          </div>
        </div>
        <div class="segmented mb-12" role="tablist" aria-label="Chart timeframe">
          <button type="button" class="seg-btn${ui.chartMode === 'daily' ? ' active' : ''}" data-action="chart-mode" data-mode="daily">Daily (7d)</button>
          <button type="button" class="seg-btn${ui.chartMode === 'weekly' ? ' active' : ''}" data-action="chart-mode" data-mode="weekly">Weekly (4w)</button>
        </div>
        <div class="chart-wrap">
          ${chartSvg}
          <div class="chart-tooltip">${tooltipHtml}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header" style="margin-bottom:10px;">
          <div>
            <div class="card-title">Category Breakdown</div>
            <div class="muted" style="font-size:12px;">10 IITD buckets · tap to filter Log</div>
          </div>
          <span class="eyebrow num privacy-val">${esc(formatINR(metrics.totalSpent))} spent</span>
        </div>
        ${renderStackedCategoryBar(bucketStatsForBar)}
        ${catLegendHtml ? `<div class="cat-legend">${catLegendHtml}</div>` : ''}
        <div class="divider"></div>
        <div>${bucketRows}</div>
      </div>

      <div class="card">
        <div class="card-header" style="margin-bottom:8px;">
          <div>
            <div class="card-title">Where Your Money Is Going</div>
            <div class="muted" style="font-size:12px;">Tap any #tag to filter Log</div>
          </div>
        </div>
        <div class="stack-sm">
          ${renderTagLeakBars(metrics.tagBreakdown, ui.filterTag)}
        </div>
      </div>

      <div class="callout">
        <span class="callout-icon">${icon('trending', 17)}</span>
        <div>${computeDynamicInsight(metrics)}</div>
      </div>
    </section>
  `;
}

// ============================================================================
// Tab 3 — Goals (Rollover + Wishlist + Ask Parents + Subs + Investing Roadmap)
// ============================================================================

function renderGoals(metrics) {
  const rb = metrics.rolloverBreakdown;
  const rolloverItems = DISCRETIONARY_IDS.map((id) => `
    <div class="rollover-item">
      <span class="muted">${esc(ROLLOVER_LABELS[id] || BUCKET_MAP[id].shortName)}</span>
      <span class="num privacy-val" style="font-weight:650;">${esc(formatINR(rb[id] || 0))}</span>
    </div>
  `).join('');

  const historyHtml = (state.rolloverHistory || []).length
    ? `
      <div class="divider"></div>
      <div class="eyebrow mb-8">Past Rollovers</div>
      <div>
        ${state.rolloverHistory.slice(0, 5).map((h) => `
          <div class="rollover-hist-row">
            <span><strong>${esc(formatMonthLabel(h.month))}</strong> <span class="muted">· ${esc(h.date)}</span></span>
            <span class="sage num privacy-val" style="font-weight:650;">+${esc(formatINR(h.amount))}</span>
          </div>
        `).join('')}
      </div>
    `
    : '';

  const wishlistCards = state.wishlistItems.length
    ? state.wishlistItems.map((item) => {
        const pct = item.target > 0 ? (item.allocated / item.target) * 100 : 0;
        const canFund = !item.bought && item.allocated < item.target;
        return `
          <div class="wishlist-card">
            <div class="row-between">
              <div style="min-width:0;">
                <div style="font-size:14px;font-weight:650;letter-spacing:-0.015em;${item.bought ? 'text-decoration:line-through;color:var(--muted);' : ''}">${esc(item.name)}</div>
                <div class="muted num privacy-val" style="font-size:12px;margin-top:2px;">${esc(formatINR(item.allocated))} of ${esc(formatINR(item.target))}</div>
              </div>
              <span class="status-pill ${item.bought ? 'is-sage' : pct >= 100 ? 'is-sage' : 'is-neutral'} num">${item.bought ? 'Bought' : `${clampPct(pct)}%`}</span>
            </div>
            <div class="progress-track thin">
              <div class="progress-fill ${item.bought || pct >= 100 ? 'is-sage' : 'is-ink'}" style="width:${clampPct(pct)}%;"></div>
            </div>
            <div class="wishlist-actions">
              ${canFund ? (() => {
                const fundChunk = Math.min(500, Math.max(0, item.target - item.allocated), state.wishlistPool > 0 ? state.wishlistPool : 500);
                const poolNote = state.wishlistPool > 0 ? ` (from ${formatINR(state.wishlistPool)} pool)` : ' (pool ₹0)';
                return `<button type="button" class="btn btn-secondary btn-sm" style="gap:0;white-space:nowrap;" data-action="wl-fund" data-id="${esc(item.id)}">Fund&nbsp;<span class="privacy-val">+${esc(formatINR(fundChunk))}</span><span class="muted privacy-val" style="font-weight:500;margin-left:4px;">${esc(poolNote.trim())}</span></button>`;
              })() : ''}
              <button type="button" class="btn btn-ghost btn-sm" data-action="wl-toggle-bought" data-id="${esc(item.id)}">${item.bought ? 'Unmark' : 'Mark Bought'}</button>
              <button type="button" class="btn btn-ghost btn-sm terracotta" data-action="wl-delete" data-id="${esc(item.id)}" aria-label="Delete ${esc(item.name)}">${icon('trash', 15)}</button>
            </div>
          </div>
        `;
      }).join('')
    : `<div class="empty-state"><strong>No wishlist items yet</strong><span>Add shoes, earbuds, or a trip fund to route surplus cash here.</span></div>`;

  const proteinBase = getBucketCaps(state.allowance, { parentsCoverProtein: false }).protein;
  const parentRowsHtml = (state.parentAskItems || []).length
    ? state.parentAskItems.map((it) => `
        <div class="parent-row">
          <button type="button" class="parent-info" data-action="pa-edit" data-id="${esc(it.id)}" aria-label="Edit ${esc(it.name)}">
            <span class="parent-title">${esc(it.name)}</span>
            <span class="parent-meta">
              <span class="parent-cat-pill">${esc(it.category)}</span>
              <span class="privacy-val">~${esc(formatINR(it.estCost))}</span>
              ${it.note ? `<span>· ${esc(it.note)}</span>` : ''}
            </span>
          </button>
          <button type="button" class="parent-status is-${esc(it.status)}" data-action="pa-cycle" data-id="${esc(it.id)}" aria-label="Cycle status for ${esc(it.name)}">${esc(PARENT_STATUS_LABELS[it.status] || it.status)}</button>
        </div>
      `).join('')
    : `<div class="empty-state">No items yet — list bulk protein, body wash, or textbooks to ask separately.</div>`;

  const activeMonth = state.activeMonth;
  const subRowsHtml = (state.subscriptions || []).length
    ? state.subscriptions.map((sub) => {
        const logged = sub.lastLoggedMonth === activeMonth;
        return `
          <div class="sub-row">
            <div class="sub-info">
              <span class="sub-title">${esc(sub.name)}</span>
              <span class="sub-day">Bills day ${esc(sub.billingDay)}</span>
            </div>
            <span class="sub-amount privacy-val">${esc(formatINR(sub.amount))}</span>
            <div class="sub-actions">
              ${logged
                ? `<span class="status-pill is-sage">Logged</span>`
                : `<button type="button" class="btn btn-secondary btn-sm" data-action="sub-log" data-id="${esc(sub.id)}">Log</button>`}
              <button type="button" class="icon-btn" style="min-width:32px;min-height:32px;width:32px;height:32px;" data-action="sub-delete" data-id="${esc(sub.id)}" aria-label="Delete ${esc(sub.name)}">${icon('trash', 14)}</button>
            </div>
          </div>
        `;
      }).join('')
    : `<div class="empty-state">Add recurring Spotify, iCloud, or YouTube plans to track them cleanly.</div>`;

  const bufPct = state.bufferTarget > 0 ? (state.bufferBalance / state.bufferTarget) * 100 : 0;
  const invCheck = state.investingChecklist || { cushion: false, learnBasics: false, directSip: false };
  const invHtml = INVEST_STEPS.map((step) => {
    const done = Boolean(invCheck[step.key]);
    return `
      <button type="button" class="invest-step${done ? ' is-done' : ''}" data-action="toggle-invest-step" data-step="${esc(step.key)}" aria-pressed="${done}">
        <span class="check-box${done ? ' checked' : ''}" style="width:20px;height:20px;">${done ? icon('check', 12) : ''}</span>
        <span style="${done ? 'text-decoration:line-through;' : 'font-weight:550;'}">${esc(step.title)}</span>
      </button>
    `;
  }).join('');

  return `
    <section class="view active" data-view="goals">
      ${renderHeader('Goals', 'Rollover, parents & SIP')}

      <div class="card">
        <div class="card-header" style="margin-bottom:8px;">
          <div>
            <span class="eyebrow">Month-End Rollover</span>
            <div class="hero-number privacy-val" style="margin-top:4px;">
              <span class="hero-cur" style="font-size:20px;">₹</span>
              <span class="hero-int" style="font-size:34px;">${esc(Math.round(metrics.rolloverEligible).toLocaleString('en-IN'))}</span>
            </div>
          </div>
          <span class="status-pill is-sage">Eligible</span>
        </div>
        <div class="muted mb-12" style="font-size:12px;">Unspent across all 7 discretionary buckets for ${esc(formatMonthLabel(state.activeMonth))}.</div>
        <div class="rollover-grid mb-12">${rolloverItems}</div>
        <button type="button" class="btn btn-primary btn-block" data-action="perform-rollover">
          Roll <span class="privacy-val">${esc(formatINR(metrics.rolloverEligible))}</span> into Wishlist ${icon('arrow-right', 16)}
        </button>
        ${historyHtml}
      </div>

      <div class="card">
        <div class="card-header" style="margin-bottom:10px;">
          <div>
            <span class="eyebrow">Wishlist Pool</span>
            <div class="num privacy-val" style="font-size:24px;font-weight:700;letter-spacing:-0.025em;margin-top:2px;">${esc(formatINR(state.wishlistPool))}</div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-action="open-new-wishlist">${icon('plus', 15)} Add Item</button>
        </div>
        <div class="stack">${wishlistCards}</div>
      </div>

      <div class="card" id="parents-card">
        <div class="card-header" style="margin-bottom:10px;">
          <div class="row">
            <span class="bucket-icon">${icon('users', 17)}</span>
            <div>
              <div class="card-title">Ask Parents Separately</div>
              <div class="muted num" style="font-size:12px;">Saves ~<span class="privacy-val">${esc(formatINR(metrics.parentAskSavingsTotal))}</span> off allowance · tap row to edit</div>
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-action="pa-toggle-form">${ui.parentFormOpen ? 'Close' : '+ Add'}</button>
        </div>

        <div class="parent-savings-banner mb-12">
          <div style="min-width:0;">
            <div style="font-size:13px;font-weight:650;">Parents cover Protein</div>
            <div class="muted" style="font-size:11.5px;">Shifts <span class="privacy-val">${esc(formatINR(proteinBase))}</span> → 60% Wishlist / 40% Buffer</div>
          </div>
          <button type="button" class="toggle-switch${metrics.parentsCoverProtein ? ' on' : ''}" data-action="toggle-parents-protein" role="switch" aria-checked="${metrics.parentsCoverProtein}" aria-label="Parents cover Protein">
            <span class="toggle-knob"></span>
          </button>
        </div>

        <div>${parentRowsHtml}</div>

        ${ui.parentFormOpen ? `
          <form class="inline-add-form" id="parent-add-form">
            <input id="pa-name" type="text" class="input" placeholder="Item (e.g. Multivitamin / Oats)" required>
            <div class="grid-2">
              <select id="pa-cat" class="select">
                <option value="Nutrition">Nutrition</option>
                <option value="Essentials">Essentials</option>
                <option value="Academics">Academics</option>
                <option value="Gear">Gear</option>
              </select>
              <input id="pa-cost" type="number" inputmode="numeric" min="0" class="input num" placeholder="Est. ₹">
            </div>
            <input id="pa-note" type="text" class="input" placeholder="Note (optional)">
            <button type="submit" class="btn btn-primary btn-sm">Add to List</button>
          </form>
        ` : ''}

        <button type="button" class="btn btn-secondary btn-block btn-sm mt-12" data-action="pa-copy-whatsapp">
          ${icon('copy', 15)} Copy WhatsApp List
        </button>
      </div>

      <div class="card" id="subs-card">
        <div class="card-header" style="margin-bottom:8px;">
          <div class="row">
            <span class="bucket-icon">${icon('repeat', 17)}</span>
            <div>
              <div class="card-title">Subscriptions</div>
              <div class="muted num" style="font-size:12px;"><span class="privacy-val">${esc(formatINR(metrics.subscriptionsMonthlyTotal))}</span>/mo active recurring</div>
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-action="sub-toggle-form">${ui.subFormOpen ? 'Close' : '+ Add'}</button>
        </div>

        <div>${subRowsHtml}</div>

        ${ui.subFormOpen ? `
          <form class="inline-add-form" id="sub-add-form">
            <input id="sub-name" type="text" class="input" placeholder="Service (e.g. ChatGPT Plus)" required>
            <div class="grid-2">
              <input id="sub-amount" type="number" inputmode="numeric" min="1" class="input num" placeholder="₹ / month" required>
              <input id="sub-day" type="number" inputmode="numeric" min="1" max="31" class="input num" placeholder="Bill day (1-31)" value="1">
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Save Subscription</button>
          </form>
        ` : ''}
      </div>

      <div class="card">
        <div class="card-header" style="margin-bottom:10px;">
          <div class="row">
            <span class="bucket-icon">${icon('shield', 17)}</span>
            <div>
              <div class="card-title">Buffer &amp; Starter SIP</div>
              <div class="muted" style="font-size:12px;">Emergency cushion &amp; Nifty 50 roadmap</div>
            </div>
          </div>
        </div>

        <div class="stack-sm mb-12">
          <div class="row-between">
            <span style="font-size:13px;font-weight:600;">Emergency Cushion</span>
            <span class="num" style="font-size:13px;font-weight:650;"><span class="privacy-val">${esc(formatINR(state.bufferBalance))}</span> <span class="muted" style="font-weight:500;">/ <span class="privacy-val">${esc(formatINR(state.bufferTarget))}</span></span></span>
          </div>
          <div class="progress-track thin">
            <div class="progress-fill is-sage" style="width:${clampPct(bufPct)}%;"></div>
          </div>
          <div class="row mt-8" style="flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" data-action="adjust-buffer" data-delta="500">+₹500</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="adjust-buffer" data-delta="1000">+₹1,000</button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="adjust-buffer" data-delta="-500">−₹500</button>
          </div>
        </div>

        <div class="divider"></div>

        <div class="stack-sm">
          <div class="row-between">
            <span class="row" style="font-size:13px;font-weight:600;">${icon('trending', 15)} Nifty 50 Index SIP</span>
            <span class="num privacy-val" style="font-size:15px;font-weight:700;">${esc(formatINR(state.sipBalance))}</span>
          </div>
          <div class="muted" style="font-size:12px;">Monthly goal: <span class="privacy-val">${esc(formatINR(state.sipMonthlyTarget))}</span> starter SIP</div>
          <div class="row mt-8" style="flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" data-action="adjust-sip" data-delta="500">+₹500</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="adjust-sip" data-delta="1000">+₹1,000</button>
          </div>
        </div>

        <div class="divider"></div>
        <div class="eyebrow">Investing Starter Roadmap</div>
        <div class="invest-roadmap">${invHtml}</div>
      </div>
    </section>
  `;
}

// ============================================================================
// Tab 4 — Log (Nightly Sort Queue + Ledger + Settings & Cloud Sync)
// ============================================================================

function getTriageDraft(tx) {
  if (!ui.triageDrafts[tx.id]) {
    ui.triageDrafts[tx.id] = {
      bucketId: tx.bucketId || 'campus',
      note: tx.note || '',
      tagText: '',
    };
  }
  return ui.triageDrafts[tx.id];
}

function renderTriageCard(metrics) {
  const list = metrics.unsortedTxs || [];
  if (!list.length) return '';

  const idx = Math.max(0, Math.min(list.length - 1, Number(ui.triageIndex) || 0));
  ui.triageIndex = idx;
  const tx = list[idx];
  const draft = getTriageDraft(tx);
  const pills = DISCRETIONARY_IDS.map((bId) => BUCKET_MAP[bId]).filter(Boolean).map((b) => `
    <button type="button" class="triage-b-pill${draft.bucketId === b.id ? ' active' : ''}" data-action="triage-bucket" data-id="${esc(tx.id)}" data-bucket="${esc(b.id)}">${esc(b.shortName)}</button>
  `).join('');

  const stepperHtml = list.length > 1
    ? `
      <div class="triage-stepper">
        <button type="button" class="triage-step-btn" data-action="triage-prev" aria-label="Previous unsorted item"${idx === 0 ? ' disabled' : ''}>${icon('chevron-left', 15)}</button>
        <span class="status-pill is-amber num">${idx + 1} of ${list.length}</span>
        <button type="button" class="triage-step-btn" data-action="triage-next" aria-label="Next unsorted item"${idx === list.length - 1 ? ' disabled' : ''}>${icon('chevron-right', 15)}</button>
      </div>
    `
    : `<span class="status-pill is-amber num">1 left</span>`;

  return `
    <div class="triage-card" id="triage-card">
      <div class="row-between">
        <div class="row" style="gap:7px;">
          <span class="amber">${icon('inbox', 16)}</span>
          <div>
            <div class="card-title">Nightly Sort Queue</div>
            <div class="muted" style="font-size:11.5px;">File 1 dump at a time into a spending bucket</div>
          </div>
        </div>
        ${stepperHtml}
      </div>
      <div class="triage-item">
        <div class="triage-top">
          <div style="min-width:0;">
            <strong style="font-size:13.5px;">${esc(tx.note)}</strong>
            <div class="muted num" style="font-size:11px;">${esc(tx.date)}</div>
          </div>
          <span class="num privacy-val" style="font-size:15px;font-weight:700;">${esc(formatINR(tx.amount))}</span>
        </div>
        <div class="triage-buckets">${pills}</div>
        <div class="triage-actions">
          <input type="text" class="kp-tag-input" data-triage-tag="${esc(tx.id)}" placeholder="Add #tag or note (optional)" value="${esc(draft.tagText)}" autocomplete="off">
          <button type="button" class="btn btn-primary btn-sm" data-action="triage-save" data-id="${esc(tx.id)}">${icon('check', 14)} Save</button>
        </div>
      </div>
    </div>
  `;
}

function getFilteredTransactions(monthTxs) {
  const q = ui.search.trim().toLowerCase();
  const bucket = ui.filterBucket;
  const tag = ui.filterTag ? normalizeTag(ui.filterTag) : null;

  return monthTxs.filter((tx) => {
    if (bucket !== 'all' && tx.bucketId !== bucket) return false;
    if (tag && !(tx.tags || []).some((t) => normalizeTag(t) === tag)) return false;
    if (q) {
      const b = BUCKET_MAP[tx.bucketId];
      const hay = `${tx.note} ${b ? b.shortName : ''} ${(tx.tags || []).join(' ')} ${tx.amount} ${tx.upiRef || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderLedgerGroups(txs) {
  if (!txs.length) {
    return `
      <div class="empty-state">
        <strong>No matching entries</strong>
        <span>Try clearing filters or tap <strong>+</strong> to log an expense.</span>
      </div>
    `;
  }
  const groups = new Map();
  for (const tx of txs) {
    if (!groups.has(tx.date)) groups.set(tx.date, []);
    groups.get(tx.date).push(tx);
  }
  return Array.from(groups.entries()).map(([date, list]) => {
    const daySum = list.reduce((s, t) => s + getNetAmount(t), 0);
    return `
      <div class="tx-group">
        <div class="tx-date-head">
          <span>${esc(formatDateHeader(date))}</span>
          <span class="privacy-val">${esc(formatINR(daySum))}</span>
        </div>
        <div class="tx-list">
          ${list.map((tx) => {
            const b = BUCKET_MAP[tx.bucketId];
            const netAmt = getNetAmount(tx);
            const refAmt = getRefundedTotal(tx);
            const tagsHtml = (tx.tags || []).slice(0, 3).map((t) => `<span class="tx-tag">${esc(t)}</span>`).join('');
            return `
              <button type="button" class="tx-row" data-action="edit-tx" data-id="${esc(tx.id)}">
                <span class="tx-icon">${icon(bucketIconName(tx.bucketId), 17)}</span>
                <span class="tx-body">
                  <span class="tx-title">${esc(tx.note)}</span>
                  <span class="tx-meta">
                    <span>${esc(b ? b.shortName : tx.bucketId)}</span>
                    ${tx.unsorted ? `<span class="dup-badge">Unsorted</span>` : ''}
                    ${refAmt > 0 ? `<span class="refund-badge privacy-val">${icon('corner-down-left', 10)}${esc(formatINR(refAmt))} back</span>` : ''}
                    ${tagsHtml ? `<span class="tx-tags">${tagsHtml}</span>` : ''}
                  </span>
                </span>
                <span style="display:flex;flex-direction:column;align-items:flex-end;flex-shrink:0;">
                  <span class="tx-amount privacy-val">${esc(formatINR(netAmt))}</span>
                  ${refAmt > 0 ? `<span class="tx-amount-sub privacy-val">${esc(formatINR(tx.amount))}</span>` : ''}
                </span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');
}

function renderLog(metrics) {
  const filtered = getFilteredTransactions(metrics.monthTxs);
  const filteredTotal = filtered.reduce((s, t) => s + getNetAmount(t), 0);

  const filterPills = [
    `<button type="button" class="pill${ui.filterBucket === 'all' ? ' active' : ''}" data-action="set-bucket-filter" data-bucket="all">All</button>`,
    ...BUCKETS.map((b) => `
      <button type="button" class="pill${ui.filterBucket === b.id ? ' active' : ''}" data-action="set-bucket-filter" data-bucket="${esc(b.id)}">${esc(b.shortName)}</button>
    `),
  ].join('');

  const activeFiltersHtml = (ui.filterTag || ui.filterBucket !== 'all' || ui.search.trim())
    ? `
      <div class="filter-bar">
        ${ui.filterTag ? `<button type="button" class="active-filter-chip" data-action="clear-tag-filter">${esc(ui.filterTag)} ${icon('x', 12)}</button>` : ''}
        <span class="muted num" style="font-size:12px;">${filtered.length} shown · <span class="privacy-val">${esc(formatINR(filteredTotal))}</span></span>
      </div>
    `
    : '';

  return `
    <section class="view active" data-view="log">
      ${renderHeader('Log', `${metrics.monthTxs.length} entries · <span class="privacy-val">${esc(formatINR(metrics.totalSpent))}</span>`)}

      ${renderTriageCard(metrics)}

      <div class="search-wrap">
        ${icon('search', 16)}
        <input id="log-search" type="search" class="search-input" placeholder="Search notes, tags, UPI ref, or ₹…" value="${esc(ui.search)}" autocomplete="off">
      </div>

      <div class="pill-scroll" role="group" aria-label="Filter by bucket">
        ${filterPills}
      </div>

      ${activeFiltersHtml}

      <div id="ledger-container" class="stack">
        ${renderLedgerGroups(filtered)}
      </div>
    </section>
  `;
}

function render() {
  syncDock();
  const metrics = computeMonthMetrics(state, state.activeMonth);
  let html = '';
  if (ui.tab === 'today') html = renderToday(metrics);
  else if (ui.tab === 'insights') html = renderInsights(metrics);
  else if (ui.tab === 'goals') html = renderGoals(metrics);
  else html = renderLog(metrics);
  viewRoot.innerHTML = html;
}

// ============================================================================
// Half-Sheet Modals (Quick-Add / Edit Expense / Wishlist / Sync UPI + Cloud)
// ============================================================================

function openSheetOverlay() {
  renderSheet();
  sheetBackdrop.classList.add('open');
  sheetBackdrop.setAttribute('aria-hidden', 'false');
}

function openNewTxSheet(prefill = null) {
  const preset = typeof prefill === 'string' ? QUICK_PRESETS.find((p) => p.id === prefill) : null;
  const src = preset || (prefill && typeof prefill === 'object' ? prefill : null);
  ui.sheet = {
    type: 'tx',
    editId: null,
    amount: src ? src.amount : '',
    bucketId: src?.bucketId || 'campus',
    note: src?.note || '',
    tags: src?.tags ? [...src.tags] : [],
    date: src?.date || todayISO(),
    unsorted: Boolean(src?.unsorted),
    source: src?.source || 'manual',
    selectedPresetId: preset ? preset.id : null,
    customTag: '',
  };
  openSheetOverlay();
}

function openEditTxSheet(txId) {
  const tx = (state.transactions || []).find((t) => t.id === txId);
  if (!tx) return;
  ui.sheet = {
    type: 'tx',
    editId: tx.id,
    amount: tx.amount,
    bucketId: tx.bucketId,
    note: tx.note,
    tags: [...(tx.tags || [])],
    date: tx.date,
    unsorted: Boolean(tx.unsorted),
    source: tx.source || 'manual',
    selectedPresetId: null,
    customTag: '',
  };
  openSheetOverlay();
}

function openWishlistSheet() {
  ui.sheet = { type: 'wishlist', name: '', target: '', allocated: '' };
  openSheetOverlay();
}

function openMonthSheet() {
  ui.sheet = { type: 'month' };
  openSheetOverlay();
}

function openSettingsSheet() {
  ui.sheet = { type: 'settings' };
  openSheetOverlay();
}

function openWidgetSheet(initialTab = 'lockscreen') {
  ui.sheet = {
    type: 'widgets',
    tab: initialTab === 'scriptable' || initialTab === 'privacy' ? initialTab : 'lockscreen',
    widgetTheme: 'auto',
  };
  openSheetOverlay();
}

function openSmsSetupSheet(initialSmsText = '') {
  stopScanCamera();
  ui.sheet = {
    type: 'sms-setup',
    testSmsText: initialSmsText,
    lastResult: null,
  };
  openSheetOverlay();
}

function openParentEditSheet(id) {
  const item = (state.parentAskItems || []).find((p) => p.id === id);
  if (!item) return;
  ui.sheet = {
    type: 'parent-edit',
    id: item.id,
    name: item.name || '',
    category: item.category || 'Essentials',
    estCost: item.estCost ? String(item.estCost) : '',
    note: item.note || '',
  };
  openSheetOverlay();
}

function openUpiSheet(initialText = '', initialMode = 'parse') {
  let items = [];
  if (initialText.trim()) {
    items = deduplicateParsed(parseBankSMSText(initialText, new Date(), state.savedPayees), state.transactions).map((it) => ({
      ...it,
      selected: !it.isDuplicate,
    }));
  }
  ui.sheet = {
    type: 'upi',
    mode: initialMode, // 'parse' | 'shortcut' | 'cloud'
    rawText: initialText,
    items,
    tokenDraft: '',
    repoDraft: syncCfg?.repo || DEFAULT_SYNC_REPO,
  };
  openSheetOverlay();
}

function closeSheet() {
  stopScanCamera();
  ui.sheet = null;
  sheetBackdrop.classList.remove('open');
  sheetBackdrop.setAttribute('aria-hidden', 'true');
}

function launchUpiApp(url) {
  window.__lastUpiLaunchUrl = url;
  const a = document.createElement('a');
  a.href = url;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

const PAY_APP_META = {
  gpay: { label: 'GPay', next: 'phonepe' },
  phonepe: { label: 'PhonePe', next: 'paytm' },
  paytm: { label: 'Paytm', next: 'gpay' },
};

function getPreferredPayApp() {
  return PAY_APP_META[state.preferredPayApp] ? state.preferredPayApp : 'gpay';
}

function getPayAppLabel(appKey) {
  return (PAY_APP_META[appKey] || PAY_APP_META.gpay).label;
}

function openShopQrSheet({ name, pa, rawQr, rawParams, pn, amount = 0 }) {
  const payload = buildPayeeQRPayload({ name, pa, pn: pn || name, rawQr, rawParams });
  if (!payload) {
    showToast('Scan or paste this shop QR first');
    return;
  }
  stopScanCamera();
  ui.sheet = {
    type: 'shop-qr',
    name: name || pn || 'Campus Shop',
    pa: pa || '',
    payload,
    amount: Math.max(0, Math.round(Number(amount) || 0)),
    isSigned: hasSignedQrParam(payload),
  };
  openSheetOverlay();
}

function openPaySheet(preferredApp = null, initialMode = 'scan', autoStartCam = true) {
  const section = getActiveKeypadSection();
  const payees = state.savedPayees || [];
  const defaultPayee = payees[0] || null;
  const resolvedApp = PAY_APP_META[preferredApp]
    ? preferredApp
    : getPreferredPayApp();
  ui.sheet = {
    type: 'pay',
    mode: initialMode, // 'scan' | 'directory'
    preferredApp: resolvedApp,
    selectedPayeeId: defaultPayee ? defaultPayee.id : null,
    amount: ui.kpTrayTotal > 0 ? ui.kpTrayTotal : '',
    note: ui.kpCustomTag && !ui.kpCustomTag.trim().startsWith('#')
      ? ui.kpCustomTag.trim()
      : (defaultPayee ? defaultPayee.name : (section.note || section.label)),
    tags: ui.kpCustomTag && ui.kpCustomTag.trim().startsWith('#')
      ? [normalizeTag(ui.kpCustomTag)].filter(Boolean)
      : (defaultPayee ? [...(defaultPayee.tags || [])] : [...(section.tags || [])]),
    bucketId: defaultPayee ? defaultPayee.bucketId : section.bucketId,
    // QR Scan & Smart Match state
    scannedQR: null, // { raw, parsed, matchedPayee, isNew, guess }
    saveScannedCheck: true,
    pasteOpen: false,
    batchMode: false,
    // Inline add/edit form state
    formOpen: false,
    editPayeeId: null,
    draftQr: '',
    draftName: '',
    draftPa: '',
    draftPn: '',
    draftBucket: section.bucketId || 'campus',
    draftTags: '',
    draftAliases: '',
    draftRawParams: {},
    cameraActive: false,
    cameraLocked: false,
    cameraMsg: '',
  };
  openSheetOverlay();
  if (autoStartCam) {
    startLiveQrScan();
  }
}

async function startLiveQrScan() {
  if (!ui.sheet || ui.sheet.type !== 'pay') return;
  stopScanCamera();
  if (!navigator.mediaDevices?.getUserMedia) {
    ui.sheet.cameraActive = false;
    ui.sheet.cameraMsg = 'Live camera unavailable — use Photo / Gallery or Paste QR below.';
    renderSheet();
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    if (!ui.sheet || ui.sheet.type !== 'pay') {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    scanStream = stream;
    ui.sheet.cameraActive = true;
    ui.sheet.cameraLocked = false;
    ui.sheet.cameraMsg = 'Point at any campus UPI QR code…';
    renderSheet();
    const video = document.getElementById('qr-scan-video');
    if (video) {
      video.muted = true;
      video.playsInline = true;
      video.setAttribute('webkit-playsinline', '');
      video.srcObject = stream;
      try {
        await video.play();
      } catch {}
      scanLoopTimer = setInterval(async () => {
        if (scanDecoding || !video || !scanStream || !ui.sheet || ui.sheet.type !== 'pay') return;
        scanDecoding = true;
        try {
          const decoded = await decodeQRFromVideo(video, scanScratchCanvas);
          if (decoded) {
            const ok = handleDecodedUpiQR(decoded, true);
            if (ok) {
              stopScanCamera();
            }
          }
        } catch {}
        scanDecoding = false;
      }, 180);
    }
  } catch (err) {
    stopScanCamera();
    if (!ui.sheet || ui.sheet.type !== 'pay') return;
    ui.sheet.cameraActive = false;
    const errName = err?.name || '';
    if (errName === 'NotAllowedError') {
      ui.sheet.cameraMsg = 'Camera access blocked — allow Camera in Safari Settings, or use Photo / Gallery.';
    } else if (errName === 'NotFoundError') {
      ui.sheet.cameraMsg = 'No camera found — use Photo / Gallery or Paste QR.';
    } else {
      ui.sheet.cameraMsg = 'Camera unavailable — tap Photo / Gallery or Paste QR below.';
    }
    renderSheet();
  }
}

function handleDecodedUpiQR(rawText, fromLiveCam = false) {
  if (!ui.sheet || ui.sheet.type !== 'pay') return false;
  const parsed = parseUpiQRString(rawText);
  if (!parsed) {
    ui.sheet.cameraMsg = 'No valid UPI QR found. Paste a upi://pay?... link or UPI ID.';
    if (!fromLiveCam) {
      showToast('Invalid UPI QR / ID');
      renderSheet();
    }
    return false;
  }

  stopScanCamera();
  ui.sheet.cameraActive = false;
  ui.sheet.cameraLocked = true;
  ui.sheet.pasteOpen = false;
  ui.sheet.draftQr = rawText;

  let matched = findSavedPayeeByQR(state.savedPayees, parsed);
  const guess = guessBucketFromQR(parsed);

  if (ui.sheet.mode === 'directory') {
    // Campus Stores directory mode: pre-fill inline form preserving untouched upiUriRaw
    const stores = state.stores || [];
    const matchedStore = stores.find((st) => {
      if (parsed.pa && st.vpa && st.vpa.trim().toLowerCase() === parsed.pa.toLowerCase()) return true;
      if (parsed.rawParams?.mid && st.rawParams?.mid && st.rawParams.mid === parsed.rawParams.mid) return true;
      return false;
    }) || null;
    const rawUri = parsed.rawQr || (/^upi:\/\/pay\?/i.test(String(rawText || '').trim()) ? String(rawText).trim() : '');
    ui.sheet.formOpen = true;
    ui.sheet.editPayeeId = matchedStore ? matchedStore.id : (ui.sheet.editPayeeId || null);
    ui.sheet.draftQr = rawUri;
    ui.sheet.draftPa = parsed.pa;
    ui.sheet.draftPn = parsed.pn || matchedStore?.payeeName || '';
    ui.sheet.draftName = matchedStore ? matchedStore.name : (ui.sheet.draftName || parsed.pn || guess.note || '');
    ui.sheet.draftBucket = matchedStore ? matchedStore.category : (ui.sheet.draftBucket || guess.bucketId);
    ui.sheet.draftTags = matchedStore ? (matchedStore.tags || []).join(', ') : (ui.sheet.draftTags || (guess.tags || []).join(', '));
    ui.sheet.draftAliases = matchedStore ? (matchedStore.smsAliases || []).join(', ') : (ui.sheet.draftAliases || '');
    ui.sheet.draftRawParams = parsed.rawParams || {};
    ui.sheet.scannedQR = { raw: rawText, parsed, matchedPayee: matchedStore, isNew: !matchedStore, guess };
    ui.sheet.cameraMsg = matchedStore
      ? `Matched store: ${matchedStore.name}${hasSignedQrParam(rawUri) ? ' · Signed QR preserved' : ''}`
      : `Captured: ${parsed.pn || parsed.pa}${hasSignedQrParam(rawUri) ? ' · Signed QR preserved' : ''}`;
    renderSheet();
    showToast(matchedStore ? `Matched ${matchedStore.name}` : 'Store QR captured — review & save');
    return true;
  }

  // Scan & Pay mode
  let autoSaved = false;
  if (matched) {
    ui.sheet.selectedPayeeId = matched.id;
    ui.sheet.bucketId = matched.bucketId;
    ui.sheet.tags = [...(matched.tags || [])];
    ui.sheet.note = matched.name;
    ui.sheet.draftRawParams = parsed.rawParams && Object.keys(parsed.rawParams).length
      ? parsed.rawParams
      : (matched.rawParams || {});
    ui.sheet.cameraMsg = '';
    ui.sheet.scannedQR = { raw: rawText, parsed, matchedPayee: matched, isNew: false, autoSaved: false, guess };
  } else {
    ui.sheet.selectedPayeeId = null;
    ui.sheet.draftPa = parsed.pa;
    ui.sheet.draftPn = parsed.pn || '';
    ui.sheet.draftName = parsed.pn || guess.note || parsed.pa.split('@')[0];
    ui.sheet.draftBucket = guess.bucketId;
    ui.sheet.draftTags = (guess.tags || []).join(', ');
    ui.sheet.draftRawParams = parsed.rawParams || {};
    ui.sheet.bucketId = guess.bucketId;
    ui.sheet.tags = [...(guess.tags || [])];
    ui.sheet.note = parsed.tn || ui.sheet.draftName;
    ui.sheet.cameraMsg = '';

    // Auto-save newly scanned Campus QR immediately so it's registered for future scans & SMS auto-match
    if (ui.sheet.saveScannedCheck) {
      const updated = upsertSavedPayee(state, {
        id: makeId('payee'),
        name: ui.sheet.draftName,
        pa: parsed.pa,
        pn: parsed.pn || ui.sheet.draftName,
        bucketId: ui.sheet.draftBucket,
        tags: [...(ui.sheet.tags || [])],
        rawParams: parsed.rawParams || {},
        rawQr: parsed.rawQr || (typeof rawText === 'string' && /^upi:\/\/pay\?/i.test(rawText.trim()) ? rawText.trim() : ''),
        scannedAt: new Date().toISOString(),
      });
      commitState(updated);
      const saved = (state.savedPayees || []).find((p) => p.pa === parsed.pa && p.name === ui.sheet.draftName)
        || (state.savedPayees || []).find((p) => p.pa === parsed.pa)
        || null;
      if (saved) {
        matched = saved;
        ui.sheet.selectedPayeeId = saved.id;
        autoSaved = true;
      }
      scheduleCloudPush();
    }
    ui.sheet.scannedQR = { raw: rawText, parsed, matchedPayee: matched, isNew: !matched, autoSaved, guess };
  }

  if (parsed.am && (!ui.sheet.amount || Number(ui.sheet.amount) <= 0)) {
    ui.sheet.amount = parsed.am;
  }

  const autoLaunch = state.autoLaunchPayOnScan !== false;
  if (autoLaunch) {
    const appKey = getPreferredPayApp();
    const appLabel = getPayAppLabel(appKey);
    const amount = Math.max(0, Math.round(Number(ui.sheet.amount) || 0));
    const pa = parsed.pa || matched?.pa || '';
    const pn = parsed.pn || matched?.pn || matched?.name || '';
    const rawParams = (parsed.rawParams && Object.keys(parsed.rawParams).length)
      ? parsed.rawParams
      : (matched?.rawParams || {});
    const rawQr = parsed.rawQr || matched?.rawQr || '';
    const note = String(ui.sheet.note || matched?.name || pn || 'UPI Payment').trim();

    // Save pendingPayment FIRST (even when amount is 0) so SMS auto-match & return banner survive iOS app switching!
    commitState(setPendingPayment(state, {
      storeId: matched?.id || null,
      storeName: matched?.name || ui.sheet.draftName || pn || note,
      category: matched?.bucketId || ui.sheet.bucketId || 'campus',
      amount,
      payeeName: matched?.name || ui.sheet.draftName || pn || note,
      pa,
      bucketId: matched?.bucketId || ui.sheet.bucketId || 'campus',
      note,
      tags: matched?.tags?.length ? [...matched.tags] : [...(ui.sheet.tags || [])],
      app: appLabel,
      status: 'awaiting_sms',
    }));

    const url = buildUpiPaymentURL({
      app: appKey,
      pa,
      pn,
      amount,
      note,
      rawParams,
      rawQr,
    });
    const signedIntact = hasSignedQrParam(rawQr);

    render();
    renderSheet();
    showToast(
      signedIntact && amount > 0
        ? `Opening signed QR untouched — enter ${formatINR(amount)} in ${appLabel}`
        : `Opening ${appLabel}${amount > 0 ? ` · ${formatINR(amount)}` : ''}…`
    );
    launchUpiApp(url);
    return true;
  }

  render();
  renderSheet();
  showToast(matched ? (autoSaved ? `Saved & recognized ${matched.name}` : `Recognized ${matched.name}`) : `New QR: ${ui.sheet.draftName}`);
  return true;
}

function renderPaySheet() {
  const s = ui.sheet;
  const payees = state.savedPayees || [];
  const selected = payees.find((p) => p.id === s.selectedPayeeId) || null;
  const scanned = s.scannedQR;
  const amtNum = Math.max(0, Math.round(Number(s.amount) || 0));
  const amtSuffix = amtNum > 0 ? ` ${formatINR(amtNum)}` : '';

  const preferredApp = getPreferredPayApp();
  const preferredLabel = getPayAppLabel(preferredApp);
  const otherApp = PAY_APP_META[preferredApp].next;
  const otherLabel = getPayAppLabel(otherApp);
  const autoLaunch = state.autoLaunchPayOnScan !== false;
  const savedChipPool = payees.filter((p) => (p.pa || '').trim().length > 0);
  const chipList = savedChipPool.length ? savedChipPool : payees.slice(0, 6);
  const savedChipsHtml = chipList.length
    ? `
      <div class="field" style="gap:6px;">
        <span class="field-label">Campus Saved Shops</span>
        <div class="qr-saved-chips" role="list" aria-label="Quick saved campus QRs">
          ${chipList.map((p) => `
            <button type="button" class="pill${selected && selected.id === p.id ? ' active' : ''}" data-action="pay-select-payee" data-id="${esc(p.id)}">${esc(p.name)}</button>
          `).join('')}
        </div>
      </div>
    `
    : '';

  const prefToggleHtml = `
    <label class="qr-save-toggle" style="justify-content:space-between;">
      <span>Auto-open ${esc(preferredLabel)} on QR scan</span>
      <input type="checkbox" id="qr-autolaunch-check" data-action="pay-toggle-autolaunch"${autoLaunch ? ' checked' : ''}>
    </label>
  `;

  const scannerStageHtml = (s.cameraActive || s.mode === 'scan')
    ? `
      <div>
        ${s.cameraActive ? `
          <div class="qr-scanner-stage">
            <video id="qr-scan-video" class="qr-video" playsinline webkit-playsinline muted autoplay></video>
            <div class="qr-reticle${s.cameraLocked ? ' is-locked' : ' is-scanning'}"></div>
          </div>
        ` : ''}
        <div class="qr-scan-actions">
          <button type="button" class="btn ${s.cameraActive ? 'btn-secondary' : 'btn-primary'} btn-sm" data-action="pay-scan-qr">
            ${icon('scan', 14)} ${s.cameraActive ? 'Stop Camera' : 'Live Scan'}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="pay-photo-qr">
            ${icon('upload', 14)} Photo
          </button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="pay-toggle-paste">
            ${icon('copy', 14)} Paste QR
          </button>
        </div>
        ${s.cameraMsg ? `<div class="muted" style="font-size:11.5px;text-align:center;margin-top:6px;">${esc(s.cameraMsg)}</div>` : ''}
        <input id="qr-photo-input" type="file" accept="image/*" capture="environment" class="sr-only" aria-hidden="true">
      </div>
    `
    : `<input id="qr-photo-input" type="file" accept="image/*" capture="environment" class="sr-only" aria-hidden="true">`;

  const pasteBoxHtml = s.pasteOpen
    ? `
      <div class="tag-input-row mt-8">
        <input id="quick-qr-paste-input" type="text" class="input" style="min-height:38px;font-size:12.5px;" placeholder="Paste upi://pay?... or merchant@okaxis" value="" autocomplete="off">
        <button type="button" class="btn btn-primary btn-sm" data-action="pay-parse-paste">Use</button>
      </div>
    `
    : '';

  const matchBannerHtml = (s.mode === 'scan' && scanned)
    ? (scanned.matchedPayee
      ? `
        <div class="qr-match-banner">
          <span class="row" style="gap:6px;min-width:0;align-items:center;">
            <span class="sage" style="display:inline-flex;flex-shrink:0;">${icon('check', 15)}</span>
            <span style="min-width:0;">${scanned.autoSaved ? 'Saved' : 'Recognized'}: <strong>${esc(scanned.matchedPayee.name)}</strong> · ${esc(BUCKET_MAP[scanned.matchedPayee.bucketId]?.shortName || scanned.matchedPayee.bucketId)}</span>
          </span>
          <button type="button" class="muted" style="font-size:11px;font-weight:600;flex-shrink:0;" data-action="pay-clear-scan">Clear</button>
        </div>
      `
      : `
        <div class="stack-sm">
          <div class="qr-match-banner is-new">
            <span>New QR detected · <strong>${esc(scanned.parsed.pn || scanned.parsed.pa)}</strong></span>
            <button type="button" class="muted" style="font-size:11px;font-weight:600;" data-action="pay-clear-scan">Clear</button>
          </div>
          <label class="qr-save-toggle">
            <input type="checkbox" id="qr-save-check" data-action="pay-toggle-save-qr"${s.saveScannedCheck ? ' checked' : ''}>
            <span>Save to Campus QRs for auto-detection</span>
          </label>
          <div class="grid-2">
            <input id="scan-new-name" type="text" class="input" style="min-height:36px;font-size:12.5px;" placeholder="Shop name" value="${esc(s.draftName)}" autocomplete="off">
            <select id="scan-new-bucket" class="select" style="min-height:36px;font-size:12.5px;">
              ${BUCKETS.map((b) => `<option value="${esc(b.id)}"${s.draftBucket === b.id ? ' selected' : ''}>${esc(b.shortName)}</option>`).join('')}
            </select>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-action="pay-save-qr-only">${icon('check', 13)} Save QR Only</button>
        </div>
      `)
    : '';

  const stores = getOrderedCampusStores();
  const presets = listCampusPresets();
  const activePreset = getCampusPreset(state.campusId || DEFAULT_CAMPUS_ID);
  const storeListHtml = stores.length
    ? stores.map((st) => {
        const isSigned = hasSignedQrParam(st.upiUriRaw || '');
        const hasVpa = Boolean((st.vpa || '').trim());
        const isReady = Boolean(st.upiUriRaw || hasVpa);
        const badgeText = isSigned ? 'Signed QR' : hasVpa ? 'UPI ID' : 'Needs QR';
        const badgeCls = isSigned ? 'is-verified' : hasVpa ? 'is-set' : 'is-empty';
        const catLabel = BUCKET_MAP[st.category]?.shortName || st.category || 'Campus';
        const tapsLabel = st.tapCount > 0 ? ` · ${st.tapCount}×` : '';
        return `
          <div class="store-dir-card${isReady ? ' is-ready' : ''}">
            <div class="store-dir-top">
              <div class="store-dir-info">
                <span class="store-dir-name">${esc(st.name)}</span>
                <span class="store-dir-meta">${esc(catLabel)}${tapsLabel}${hasVpa ? ` · ${esc(st.vpa)}` : ' · Upload QR photo or scan'}</span>
              </div>
              <span class="payee-badge ${badgeCls}">${esc(badgeText)}</span>
            </div>
            <div class="store-dir-actions">
              ${isReady
                ? `<button type="button" class="btn btn-primary btn-sm btn-pay-now" data-action="store-quick-pay" data-id="${esc(st.id)}">${icon('zap', 13)} Pay via ${esc(preferredLabel)}</button>`
                : `<button type="button" class="btn btn-secondary btn-sm btn-pay-now" data-action="store-edit" data-id="${esc(st.id)}">${icon('upload', 13)} Add QR Photo</button>`}
              ${isReady ? `<button type="button" class="icon-btn" style="min-width:34px;min-height:34px;width:34px;height:34px;" data-action="store-show-qr" data-id="${esc(st.id)}" aria-label="Show QR for ${esc(st.name)}">${icon('qr', 14)}</button>` : ''}
              ${hasVpa ? `<button type="button" class="icon-btn" style="min-width:34px;min-height:34px;width:34px;height:34px;" data-action="pay-copy-pa" data-pa="${esc(st.vpa)}" aria-label="Copy UPI ID for ${esc(st.name)}">${icon('copy', 14)}</button>` : ''}
              <button type="button" class="icon-btn" style="min-width:34px;min-height:34px;width:34px;height:34px;" data-action="store-edit" data-id="${esc(st.id)}" aria-label="Edit ${esc(st.name)}">${icon('edit', 14)}</button>
              <button type="button" class="icon-btn" style="min-width:34px;min-height:34px;width:34px;height:34px;" data-action="store-delete" data-id="${esc(st.id)}" aria-label="Delete ${esc(st.name)}">${icon('trash', 14)}</button>
            </div>
          </div>
        `;
      }).join('')
    : `<div class="muted" style="font-size:12px;">No campus stores saved yet — load the IITD preset or upload a store QR photo.</div>`;

  const draftHasSigned = hasSignedQrParam(s.draftQr || '');
  const formHtml = s.formOpen
    ? `
      <form class="inline-add-form" id="payee-form">
        ${s.batchMode ? `<div class="qr-batch-banner"><span><strong>Batch Scan Mode</strong> — Save &amp; jump straight to the next shop QR.</span></div>` : ''}
        <div class="row-between" style="gap:6px;flex-wrap:wrap;">
          <strong style="font-size:12.5px;">${s.editPayeeId ? 'Edit Campus Store' : 'Add Campus Store'}</strong>
          <div class="row" style="gap:6px;">
            <button type="button" class="scan-btn" style="min-height:30px;padding:0 9px;font-size:11.5px;" data-action="pay-photo-qr">${icon('upload', 13)} QR Photo</button>
            <button type="button" class="scan-btn" style="min-height:30px;padding:0 9px;font-size:11.5px;" data-action="pay-scan-qr">${icon('scan', 13)} ${s.cameraActive ? 'Stop Cam' : 'Scan'}</button>
          </div>
        </div>
        ${draftHasSigned ? `<span class="qr-signed-pill">${icon('check', 12)} Signed QR preserved verbatim (untouched)</span>` : ''}
        <div class="field">
          <label class="field-label" for="payee-qr-input">Merchant QR (upi://pay?…) or UPI ID</label>
          <input id="payee-qr-input" type="text" class="input" style="min-height:38px;font-size:12.5px;" placeholder="upi://pay?pa=shop@okaxis&pn=Shop&mc=5812…" value="${esc(s.draftQr)}" autocomplete="off">
        </div>
        <div class="grid-2">
          <input id="payee-name-input" type="text" class="input" style="min-height:38px;font-size:13px;" placeholder="Store name" value="${esc(s.draftName)}" required>
          <input id="payee-pa-input" type="text" class="input" style="min-height:38px;font-size:13px;" placeholder="UPI ID (optional)" value="${esc(s.draftPa)}" autocomplete="off">
        </div>
        <div class="grid-2">
          <select id="payee-bucket-input" class="select" style="min-height:38px;font-size:12.5px;">
            ${BUCKETS.map((b) => `<option value="${esc(b.id)}"${s.draftBucket === b.id ? ' selected' : ''}>${esc(b.shortName)}</option>`).join('')}
          </select>
          <input id="payee-tags-input" type="text" class="input" style="min-height:38px;font-size:12.5px;" placeholder="#tags (comma sep)" value="${esc(s.draftTags)}" autocomplete="off">
        </div>
        <input id="payee-aliases-input" type="text" class="input" style="min-height:38px;font-size:12.5px;" placeholder="SMS alias(es), comma sep (optional)" value="${esc(s.draftAliases || '')}" autocomplete="off">
        <div class="row" style="gap:6px;">
          <button type="submit" class="btn btn-primary btn-sm" style="flex:1;">${s.batchMode ? 'Save & Scan Next' : (s.editPayeeId ? 'Update Store' : 'Save Store')}</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="pay-close-form">Cancel</button>
        </div>
      </form>
    `
    : '';

  const copyPaTarget = (s.mode === 'scan' && scanned?.parsed?.pa) || selected?.pa || '';

  const payActionRowHtml = `
    <div class="pay-action-row">
      <button type="button" class="btn btn-primary pay-primary-cta" data-action="pay-launch" data-app="${preferredApp}" id="pay-primary-btn">Pay${esc(amtSuffix)} via ${esc(preferredLabel)}</button>
      <button type="button" class="switch-app-pill" data-action="pay-set-app" data-app="${otherApp}" aria-label="Switch payment app to ${esc(otherLabel)}">
        <span>${esc(otherLabel)}</span>${icon('repeat', 14)}
      </button>
    </div>
  `;

  const bodyHtml = s.mode === 'directory'
    ? `
      <div class="campus-preset-row">
        <span>Campus: <strong>${esc(activePreset ? activePreset.name : (state.campusId || 'IIT Delhi'))}</strong>${presets.length > 1 ? ` (${presets.length})` : ''}</span>
        <button type="button" class="btn btn-secondary btn-sm" style="min-height:30px;font-size:11.5px;" data-action="store-load-preset" data-campus="${esc(activePreset?.id || DEFAULT_CAMPUS_ID)}">Load Preset</button>
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary btn-sm" style="flex:1;min-height:42px;" data-action="pay-photo-qr">${icon('upload', 14)} Add via QR Photo</button>
        <button type="button" class="btn btn-secondary btn-sm" style="min-height:42px;" data-action="pay-batch-scan">${icon('scan', 14)} Batch Scan</button>
      </div>
      ${scannerStageHtml}
      ${formHtml}
      <div class="field">
        <span class="field-label">Saved Campus Stores (${stores.length})</span>
        <div class="store-list-stack">${storeListHtml}</div>
      </div>
      <div class="npci-note">Tapping <strong>Pay</strong> opens ${esc(preferredLabel)} immediately with the raw QR untouched — enter exact ₹ inside ${esc(preferredLabel)}, and the next bank debit SMS auto-logs it.</div>
    `
    : `
      ${scannerStageHtml}
      ${savedChipsHtml}
      ${pasteBoxHtml}
      ${matchBannerHtml}
      <div class="field">
        <span class="field-label">Amount &amp; Note</span>
        <div class="amount-stepper">
          <button type="button" class="stepper-btn" data-action="pay-step" data-delta="20">+20</button>
          <div class="amount-input-wrap">
            <span class="amount-input-cur">₹</span>
            <input id="pay-amount-input" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" class="amount-input" placeholder="0" value="${esc(s.amount)}" style="${amountInputStyle(s.amount)}" aria-label="Payment amount">
          </div>
          <button type="button" class="stepper-btn" data-action="pay-step" data-delta="50">+50</button>
        </div>
        <input id="pay-note-input" type="text" class="input mt-8" style="min-height:44px;font-size:13.5px;" placeholder="Note (optional)" value="${esc(s.note)}" autocomplete="off">
      </div>
      ${payActionRowHtml}
      ${(copyPaTarget || scanned?.parsed?.rawQr || selected?.rawQr) ? `
        <div class="pay-fallback-row">
          <button type="button" class="btn btn-secondary btn-sm" data-action="pay-copy-open" data-app="${preferredApp}">${icon('copy', 14)} Copy ID &amp; Open ${esc(preferredLabel)}</button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="pay-show-qr" aria-label="Show saved shop QR">${icon('qr', 14)} Shop QR</button>
        </div>
      ` : ''}
      ${prefToggleHtml}
      <div class="npci-note">Signed standee QRs (<code>sign=</code>) open <strong>untouched</strong> to prevent NPCI errors — type the amount inside ${esc(preferredLabel)}. For GPay iOS blocks, use <strong>Copy ID &amp; Open</strong> or save the <strong>Shop QR</strong> for Gallery scan.</div>
    `;

  sheetEl.innerHTML = `
    <div class="sheet-grab"></div>
    <div class="sheet-header">
      <button type="button" class="sheet-header-btn" data-action="close-sheet">Close</button>
      <h2 id="sheet-title" class="sheet-title">Scan &amp; Pay</h2>
      <button type="button" class="sheet-header-btn primary" data-action="pay-open-add">+ Add</button>
    </div>
    <div class="sheet-body">
      <div class="segmented" role="tablist" aria-label="Pay sheet mode">
        <button type="button" class="seg-btn${s.mode === 'scan' ? ' active' : ''}" data-action="pay-mode" data-mode="scan">Scan &amp; Pay</button>
        <button type="button" class="seg-btn${s.mode === 'directory' ? ' active' : ''}" data-action="pay-mode" data-mode="directory">Campus Stores (${stores.length})</button>
      </div>
      ${bodyHtml}
    </div>
  `;
}

function renderUpiSheet() {
  const s = ui.sheet;
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const autoFlag = ui.shortcutAutoLog ? '1' : '0';
  const smsShortcutUrl = `${baseUrl}?sms=[Shortcut Input]&auto=${autoFlag}`;
  const quickShortcutUrl = `${baseUrl}?add=170&bucket=campus&note=Night+Mess&tags=night-mess&auto=1`;
  const selectedCount = (s.items || []).filter((i) => i.selected).length;
  const zeroSmsBanner = `
    <div class="widget-banner">
      <span>100% optional — prefer Lock Screen Widgets for Zero-SMS logging.</span>
      <button type="button" class="widget-banner-btn" data-action="open-widget-sheet">Open Widgets →</button>
    </div>
  `;

  let bodyHtml = '';
  let footerHtml = '';

  if (s.mode === 'shortcut') {
    bodyHtml = `
      ${zeroSmsBanner}
      <div class="shortcut-steps">
        <div class="shortcut-step">
          <div class="row-between" style="gap:6px;">
            <strong>SMS Automation Mode</strong>
          </div>
          <div class="shortcut-mode-row mt-8" role="group" aria-label="Shortcut auto-log mode">
            <button type="button" class="seg-btn${ui.shortcutAutoLog ? ' active' : ''}" data-action="shortcut-auto-mode" data-auto="1">Silent Auto-Log (&amp;auto=1)</button>
            <button type="button" class="seg-btn${!ui.shortcutAutoLog ? ' active' : ''}" data-action="shortcut-auto-mode" data-auto="0">Review First (&amp;auto=0)</button>
          </div>
          <span class="muted" style="font-size:11px;">${ui.shortcutAutoLog ? 'Logs non-duplicate SBI/ICICI debits instantly & pushes to private repo if connected.' : 'Opens pre-parsed preview sheet so you can confirm or tweak bucket.'}</span>
        </div>
        <div class="shortcut-step">
          <strong>1. Create Personal Automation (iPhone)</strong>
          <span class="muted">Shortcuts → Automation → <strong>+</strong> → <strong>Message</strong> (run immediately):<br>
            • <strong>SBI:</strong> contains <code>debited by</code>, <code>debited from</code>, or <code>Debited INR</code><br>
            • <strong>ICICI:</strong> contains <code>ICICI Bank Acct</code>, <code>debited for Rs</code>, or <code>debited with INR</code></span>
        </div>
        <div class="shortcut-step">
          <strong>2. Action → URL Encode + Open URLs</strong>
          <span class="muted">Pass <em>Shortcut Input</em> through <strong>URL Encode</strong>, then open this local deep-link:</span>
          <code class="shortcut-code">${esc(smsShortcutUrl)}</code>
          <div class="row mt-8" style="flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" data-action="copy-text" data-text="${esc(smsShortcutUrl)}">${icon('copy', 14)} Copy Deep-Link</button>
            <button type="button" class="shortcut-test-btn" data-action="shortcut-test-sample">${icon('zap', 13)} Test SBI/ICICI Deep-Link Live</button>
          </div>
        </div>
        <div class="shortcut-step">
          <strong>3. Optional: 1-Tap Back-Tap Quick Log</strong>
          <span class="muted">Direct log link (skips SMS parsing):</span>
          <code class="shortcut-code">${esc(quickShortcutUrl)}</code>
          <button type="button" class="btn btn-secondary btn-sm mt-8" data-action="copy-text" data-text="${esc(quickShortcutUrl)}">${icon('copy', 14)} Copy Quick-Add Link</button>
        </div>
      </div>
    `;
  } else if (s.mode === 'cloud') {
    const cfg = getSyncConfig();
    const configured = isSyncConfigured(cfg);
    if (configured) {
      let pairUrl = '';
      let qrSvg = '';
      try {
        pairUrl = buildDevicePairURL(baseUrl, cfg);
        qrSvg = renderQRSVG(pairUrl, 204);
      } catch {
        pairUrl = '';
        qrSvg = '';
      }
      bodyHtml = `
        <div class="sync-box">
          <div class="row-between">
            <span class="row" style="font-weight:650;font-size:13.5px;">
              <span class="sync-dot ${syncDotClass()}"></span>
              <span>Private Repo Connected</span>
            </span>
            <span class="muted num" style="font-size:11.5px;">${esc(formatSyncTime(cfg.lastSyncAt))}</span>
          </div>
          <div class="muted" style="font-size:11.5px;">Repo: <code style="font-size:10.5px;">${esc(cfg.repo)}</code> · CRDT-lite merge with HTTP 409 retry.</div>
          ${ui.syncError ? `<div class="terracotta" style="font-size:12px;">${esc(ui.syncError)}</div>` : ''}
          <button type="button" class="btn btn-primary btn-sm btn-block" data-action="cloud-sync-now"${ui.syncBusy ? ' disabled' : ''}>
            ${icon('refresh', 14)} ${ui.syncBusy ? 'Syncing…' : 'Sync Now'}
          </button>
        </div>
        ${pairUrl ? `
          <div class="qr-card">
            ${qrSvg ? `<div class="qr-frame" role="img" aria-label="QR code to pair iPhone">${qrSvg}</div>` : ''}
            <div class="qr-caption">Point your iPhone Camera here to pair &amp; sync instantly</div>
            <code class="pair-link-box">${esc(pairUrl)}</code>
            <button type="button" class="btn btn-secondary btn-sm btn-block" data-action="copy-text" data-text="${esc(pairUrl)}">${icon('link', 14)} Copy Pairing Link</button>
          </div>
        ` : ''}
        <button type="button" class="btn btn-danger btn-sm btn-block" data-action="cloud-disconnect">Disconnect</button>
      `;
    } else {
      bodyHtml = `
        <div class="sync-box">
          <strong style="font-size:13.5px;">₹0 Private GitHub Repo Sync</strong>
          <span class="muted" style="font-size:12px;line-height:1.45;">
            Stores <code>${esc(DEFAULT_SYNC_FILE)}</code> inside your truly private repo.<br>
            <strong>Repository access</strong> → Only select repositories → <code>money-os-data</code><br>
            <strong>Permissions</strong> → Contents: Read and write
          </span>
          <a class="token-guide-link mt-8" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">${icon('external', 13)} 1. Create Single-Repo Token on GitHub ↗</a>
          <div class="field mt-8">
            <label class="field-label" for="sync-repo-input">Private Repository</label>
            <input id="sync-repo-input" type="text" class="input" placeholder="${esc(DEFAULT_SYNC_REPO)}" value="${esc(s.repoDraft || DEFAULT_SYNC_REPO)}" autocomplete="off">
          </div>
          <div class="field">
            <label class="field-label" for="sync-token-input">GitHub Token (Contents R/W)</label>
            <input id="sync-token-input" type="password" class="input" placeholder="github_pat_... or ghp_..." value="${esc(s.tokenDraft)}" autocomplete="off">
          </div>
          ${ui.syncError ? `<div class="terracotta" style="font-size:12px;">${esc(ui.syncError)}</div>` : ''}
          <button type="button" class="btn btn-primary btn-sm btn-block" data-action="cloud-connect"${ui.syncBusy ? ' disabled' : ''}>
            ${icon('cloud', 14)} ${ui.syncBusy ? 'Connecting…' : 'Connect & Sync Now'}
          </button>
        </div>
      `;
    }
  } else {
    bodyHtml = `
      ${zeroSmsBanner}
      <div class="field">
        <span class="field-label">Paste SBI / ICICI Debit SMS (100% On-Device)</span>
        <textarea id="upi-raw-input" class="upi-textarea" placeholder="Paste SBI / ICICI debit SMS messages here (blank line separated or YYYY-MM-DD | SMS)…">${esc(s.rawText)}</textarea>
      </div>
      <div class="grid-3">
        <button type="button" class="btn btn-primary btn-sm" data-action="upi-parse">Parse SMS</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="upi-sample">Try Sample</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="upi-csv-open">${icon('file-text', 14)} CSV</button>
      </div>
      ${s.items.length ? `
        <div class="field">
          <div class="row-between">
            <span class="field-label">Preview (${s.items.length} debits found)</span>
            <span class="muted num" style="font-size:11.5px;">${selectedCount} selected</span>
          </div>
          <div class="upi-preview-list">
            ${s.items.map((item, idx) => {
              const bankCls = item.bank === 'SBI' ? 'is-sbi' : item.bank === 'ICICI' ? 'is-icici' : 'is-upi';
              return `
                <div class="upi-item${item.isDuplicate ? ' is-dup' : ''}">
                  <div class="upi-item-top">
                    <input type="checkbox" data-action="upi-toggle-item" data-idx="${idx}"${item.selected ? ' checked' : ''} aria-label="Select ${esc(item.note)}" style="width:18px;height:18px;margin-top:2px;flex-shrink:0;accent-color:var(--sage);">
                    <div style="flex:1;min-width:0;">
                      <div class="row-between" style="gap:6px;">
                        <span style="font-size:13.5px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(item.note)}</span>
                        <span class="num" style="font-size:13.5px;font-weight:700;flex-shrink:0;">${esc(formatINR(item.amount))}</span>
                      </div>
                      <div class="row" style="flex-wrap:wrap;gap:5px;margin-top:3px;">
                        <span class="bank-badge ${bankCls}">${esc(item.bank)}</span>
                        <span class="muted num" style="font-size:11px;">${esc(item.date)}</span>
                        ${item.upiRef ? `<span class="muted num" style="font-size:10.5px;">Ref ${esc(item.upiRef.slice(-6))}</span>` : ''}
                        ${item.matchedPayeeId ? `<span class="status-pill is-sage" style="padding:1px 6px;font-size:10px;">Campus QR match</span>` : ''}
                        ${item.yuluTopUp ? `<span class="status-pill is-sage" style="padding:1px 6px;font-size:10px;">+Yulu Wallet</span>` : ''}
                        ${item.isDuplicate ? `<span class="dup-badge">${esc(item.dupReason || 'Duplicate')}</span>` : ''}
                      </div>
                    </div>
                  </div>
                  <select class="select" data-action="upi-item-bucket" data-idx="${idx}" style="min-height:36px;padding:6px 32px 6px 10px;font-size:12.5px;">
                    ${BUCKETS.map((b) => `<option value="${esc(b.id)}"${item.bucketId === b.id ? ' selected' : ''}>${esc(b.shortName)}</option>`).join('')}
                  </select>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : `<div class="muted" style="font-size:12px;text-align:center;padding:8px 4px;">OTPs, credits, refunds &amp; failed alerts are automatically skipped.</div>`}
    `;

    if (s.items.length) {
      footerHtml = `<div class="sheet-footer"><button type="button" class="btn btn-primary btn-block" data-action="upi-import"${selectedCount === 0 ? ' disabled' : ''}>Import ${selectedCount} Selected ${selectedCount === 1 ? 'Debit' : 'Debits'}</button></div>`;
    }
  }

  sheetEl.innerHTML = `
    <div class="sheet-grab"></div>
    <div class="sheet-header">
      <button type="button" class="sheet-header-btn" data-action="close-sheet">Close</button>
      <h2 id="sheet-title" class="sheet-title">Sync &amp; Catch-Up</h2>
      <span style="width:52px;"></span>
    </div>
    <div class="sheet-body">
      <div class="segmented" role="tablist" aria-label="Sync mode">
        <button type="button" class="seg-btn${s.mode === 'parse' ? ' active' : ''}" data-action="upi-mode" data-mode="parse">UPI SMS</button>
        <button type="button" class="seg-btn${s.mode === 'shortcut' ? ' active' : ''}" data-action="upi-mode" data-mode="shortcut">Shortcuts</button>
        <button type="button" class="seg-btn${s.mode === 'cloud' ? ' active' : ''}" data-action="upi-mode" data-mode="cloud">Cloud Sync</button>
      </div>
      ${bodyHtml}
    </div>
    ${footerHtml}
  `;
}

function renderWidgetSheet() {
  const s = ui.sheet;
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const metrics = computeMonthMetrics(state, state.activeMonth);
  const safeRounded = Math.round(metrics.safeToSpendToday);
  const safeStr = formatINR(safeRounded);
  const daysLeft = metrics.daysRemaining;
  const paceCls =
    safeRounded < 0 || metrics.dailyRoutineRemaining < 0 || (metrics.overTodayBy || 0) > 0
      ? 'is-terracotta'
      : metrics.weeklyCampus?.status === 'watch'
        ? 'is-amber'
        : '';
  const themeCls =
    s.widgetTheme === 'dark' ? ' is-preview-dark' : s.widgetTheme === 'light' ? ' is-preview-light' : '';

  const previewPresets = WIDGET_PRESETS.slice(0, 3);
  const shortcutTemplateUrl = buildQuickAddUrl(baseUrl, {
    amount: '[Provided Input]',
    bucketId: 'campus',
    note: 'Night Mess',
    tags: ['night-mess', 'campus'],
    auto: true,
  });
  const focusPadUrl = buildFocusPadUrl(baseUrl);
  const scanPayUrl = buildScanPayUrl(baseUrl);

  const previewStageHtml = `
    <div class="widget-preview-stage" aria-label="Live widget previews">
      <div class="widget-preview-label">
        <span>Live Preview</span>
        <span>Zero-SMS · Offline</span>
      </div>
      <div class="lock-mock-card" role="group" aria-label="iPhone Lock Screen widget preview">
        <div class="lock-mock-time">9:41</div>
        <div class="lock-mock-row">
          <div class="lock-widget-rect">
            <span class="lock-widget-eyebrow">Money OS · Safe Today</span>
            <span class="lock-widget-val privacy-val">${esc(safeStr)}</span>
            <span class="lock-widget-sub">${esc(daysLeft)}d left · Tap to log</span>
          </div>
          <button type="button" class="lock-widget-circ" data-action="widget-test-pad" aria-label="Test quick keypad">
            <span class="lock-widget-circ-lbl">LOG</span>
            <span class="lock-widget-circ-sym">₹</span>
          </button>
        </div>
      </div>
      <div class="home-widget-med${themeCls}" role="group" aria-label="Home Screen 4x2 widget preview">
        <button type="button" class="home-widget-left" data-action="widget-test-pad">
          <span class="home-widget-eyebrow">
            <span class="home-widget-dot ${paceCls}"></span>
            <span>Safe Today</span>
          </span>
          <span class="home-widget-val privacy-val">${esc(safeStr)}</span>
          <span class="home-widget-sub">${esc(daysLeft)}d left</span>
          <span class="home-widget-cta">Open keypad →</span>
        </button>
        <div class="home-widget-grid">
          ${previewPresets.map((p) => `
            <button type="button" class="home-widget-tile" data-action="widget-test-preset" data-preset="${esc(p.id)}" title="Tap to test-log ${esc(p.label)}">
              <span class="home-widget-tile-name">${esc(p.label)}</span>
              <span class="home-widget-tile-amt">${esc(formatINR(p.amount))}</span>
            </button>
          `).join('')}
          <button type="button" class="home-widget-tile is-accent" data-action="widget-test-pad">
            <span class="home-widget-tile-name">+ Custom</span>
            <span class="home-widget-tile-amt">₹ Pad</span>
          </button>
        </div>
      </div>
    </div>
  `;

  let bodyHtml = '';
  if (s.tab === 'scriptable') {
    bodyHtml = `
      <div class="settings-row">
        <span class="field-label">Widget Theme (Scriptable JS)</span>
        <div class="segmented" role="group" aria-label="Widget appearance">
          <button type="button" class="seg-btn${s.widgetTheme === 'auto' ? ' active' : ''}" data-action="widget-theme" data-wtheme="auto">Auto</button>
          <button type="button" class="seg-btn${s.widgetTheme === 'dark' ? ' active' : ''}" data-action="widget-theme" data-wtheme="dark">Obsidian Dark</button>
          <button type="button" class="seg-btn${s.widgetTheme === 'light' ? ' active' : ''}" data-action="widget-theme" data-wtheme="light">Warm Paper</button>
        </div>
      </div>
      <div class="grid-2">
        <button type="button" class="btn btn-primary btn-sm" data-action="widget-copy-script">${icon('copy', 14)} Copy Scriptable JS</button>
        <button type="button" class="btn btn-secondary btn-sm" data-action="widget-download-script">${icon('download', 14)} Download .js</button>
      </div>
      <div class="shortcut-steps">
        <div class="shortcut-step">
          <strong>1. Install free Scriptable (iOS App Store)</strong>
          <span class="muted">Zero Apple Developer fee, zero 7-day expiry, zero SMS access.</span>
        </div>
        <div class="shortcut-step">
          <strong>2. Create Widget Script</strong>
          <span class="muted">Open Scriptable → tap <strong>+</strong> → paste the copied JS → name it <strong>Money OS</strong>.</span>
        </div>
        <div class="shortcut-step">
          <strong>3. Pin to Lock Screen or Home Screen</strong>
          <span class="muted">Long-press Lock Screen or Home Screen → Add Widget → <strong>Scriptable</strong> (Circular, Rectangular, Small, or Medium) → choose <strong>Money OS</strong>.</span>
        </div>
        <div class="shortcut-step">
          <strong>Zero-Token Offline Mode (Default)</strong>
          <span class="muted"><code>GITHUB_TOKEN</code> starts empty so zero credentials or network calls run. Paste a read-only single-repo token locally inside Scriptable only if you want live <em>Safe Today</em> synced from <code>${esc(syncCfg?.repo || DEFAULT_SYNC_REPO)}</code>.</span>
        </div>
      </div>
    `;
  } else if (s.tab === 'privacy') {
    bodyHtml = `
      <div class="widget-privacy-list">
        <div class="widget-privacy-item">
          <div class="widget-privacy-icon">${icon('shield', 16)}</div>
          <div class="widget-privacy-body">
            <div class="widget-privacy-title">Zero SMS Reading</div>
            <div class="widget-privacy-desc">Money OS never reads your Messages app, OTPs, credits, salary/allowance alerts, or bank balances.</div>
          </div>
        </div>
        <div class="widget-privacy-item">
          <div class="widget-privacy-icon">${icon('lock', 16)}</div>
          <div class="widget-privacy-body">
            <div class="widget-privacy-title">Clean Widget URLs Only</div>
            <div class="widget-privacy-desc">Lock Screen &amp; Home Screen widgets only send <code>?add=50&amp;bucket=campus</code> or <code>?focus=pad</code> — never raw bank SMS text or account digits.</div>
          </div>
        </div>
        <div class="widget-privacy-item">
          <div class="widget-privacy-icon">${icon('smartphone', 16)}</div>
          <div class="widget-privacy-body">
            <div class="widget-privacy-title">100% On-Device Storage</div>
            <div class="widget-privacy-desc">Static GitHub Pages PWA with zero backend server, zero database, zero trackers, and full offline logging.</div>
          </div>
        </div>
        <div class="widget-privacy-item">
          <div class="widget-privacy-icon">${icon('cloud', 16)}</div>
          <div class="widget-privacy-body">
            <div class="widget-privacy-title">Private Sync Strictly Optional</div>
            <div class="widget-privacy-desc">Off by default. If you opt in, data syncs only to your own private GitHub repo (<code>money-os-data</code>) using a local token.</div>
          </div>
        </div>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="shortcut-steps">
        <div class="shortcut-step">
          <strong>1. Create “Log ₹” Shortcut (Zero Extra Apps)</strong>
          <span class="muted">Open Apple <strong>Shortcuts</strong> → tap <strong>+</strong> → add:<br>
            • <strong>Ask for Input</strong> → Type: <em>Number</em> (Prompt: “Amount ₹”)<br>
            • <strong>Choose from Menu</strong> → add the 7 IITD buckets below<br>
            • Under each item, add <strong>Open URLs</strong> with its clean URL</span>
          <code class="shortcut-code">${esc(shortcutTemplateUrl)}</code>
          <div class="row mt-8" style="flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" data-action="copy-text" data-text="${esc(shortcutTemplateUrl)}">${icon('copy', 14)} Copy Template URL</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="copy-text" data-text="${esc(focusPadUrl)}">${icon('copy', 14)} Open Keypad</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="copy-text" data-text="${esc(scanPayUrl)}">${icon('scan', 14)} Scan Shop QR</button>
          </div>
        </div>
        <div class="shortcut-step">
          <strong>2. Pin to Lock Screen (iOS 18+)</strong>
          <span class="muted">Long-press Lock Screen → <strong>Customize</strong> → Lock Screen Widget or Bottom Corner button → <strong>Shortcuts</strong> → <strong>Log ₹</strong>. Also works via Control Center, Action Button, or Back Tap.</span>
        </div>
      </div>

      <div class="settings-row">
        <span class="field-label">1-Tap Preset Links (Zero-SMS)</span>
        <div class="widget-preset-list">
          ${WIDGET_PRESETS.map((p) => {
            const url = buildQuickAddUrl(baseUrl, {
              amount: p.amount,
              bucketId: p.bucketId,
              note: p.note,
              tags: p.tags,
              auto: true,
            });
            return `
              <div class="widget-preset-row">
                <div class="widget-preset-meta">
                  <span class="widget-preset-title">${esc(p.label)} · ${esc(formatINR(p.amount))}</span>
                  <span class="widget-preset-sub">${esc(p.sub)} · ${esc(BUCKET_MAP[p.bucketId]?.shortName || p.bucketId)}</span>
                </div>
                <div class="widget-preset-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-action="copy-text" data-text="${esc(url)}">Copy</button>
                  <button type="button" class="btn btn-primary btn-sm" data-action="widget-test-preset" data-preset="${esc(p.id)}">Test</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="settings-row">
        <span class="field-label">7-Bucket Menu URLs (for Choose from Menu)</span>
        <div class="widget-preset-list">
          ${WIDGET_MENU_BUCKETS.map((b) => {
            const url = buildQuickAddUrl(baseUrl, {
              amount: '[Provided Input]',
              bucketId: b.bucketId,
              note: b.note,
              tags: b.tags,
              auto: true,
              unsorted: b.unsorted,
            });
            return `
              <div class="widget-preset-row">
                <div class="widget-preset-meta">
                  <span class="widget-preset-title">${esc(b.label)}</span>
                  <span class="widget-preset-sub">${b.unsorted ? 'Unsorted queue' : esc(BUCKET_MAP[b.bucketId]?.shortName || b.bucketId)} · auto=1</span>
                </div>
                <div class="widget-preset-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-action="copy-text" data-text="${esc(url)}">${icon('copy', 13)} Copy</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  sheetEl.innerHTML = `
    <div class="sheet-grab"></div>
    <div class="sheet-header">
      <button type="button" class="sheet-header-btn" data-action="close-sheet">Close</button>
      <h2 id="sheet-title" class="sheet-title">Lock Screen &amp; Widgets</h2>
      <span class="status-pill is-sage" style="font-size:10.5px;padding:3px 8px;flex-shrink:0;">Zero-SMS</span>
    </div>
    <div class="sheet-body">
      ${previewStageHtml}
      <div class="segmented" role="tablist" aria-label="Widget setup options">
        <button type="button" class="seg-btn${s.tab === 'lockscreen' ? ' active' : ''}" data-action="widget-tab" data-tab="lockscreen">Lock Screen</button>
        <button type="button" class="seg-btn${s.tab === 'scriptable' ? ' active' : ''}" data-action="widget-tab" data-tab="scriptable">Home Widget</button>
        <button type="button" class="seg-btn${s.tab === 'privacy' ? ' active' : ''}" data-action="widget-tab" data-tab="privacy">Privacy</button>
      </div>
      ${bodyHtml}
    </div>
  `;
}

function renderSmsSetupSheet() {
  const s = ui.sheet;
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const automationUrl = `${baseUrl}?sms=[URL Encoded Text]&auto=1`;
  const pending = state.pendingPayment;
  const activePending = isPendingPaymentActive(pending, Date.now(), PENDING_PAYMENT_TTL_MS);
  const pendingLine = pending
    ? activePending
      ? `<span class="qr-signed-pill">${icon('check', 12)} Active intent: ${esc(pending.storeName || pending.payeeName)} (${esc(BUCKET_MAP[pending.category || pending.bucketId]?.shortName || 'Campus')})</span>`
      : `<span class="status-pill is-terracotta">Expired intent — SMS will log as Unsorted</span>`
    : `<span class="muted" style="font-size:11.5px;">No active pending intent — next SMS will log as Unsorted for 1-tap triage.</span>`;

  sheetEl.innerHTML = `
    <div class="sheet-grab"></div>
    <div class="sheet-header">
      <button type="button" class="sheet-header-btn" data-action="close-sheet">Close</button>
      <h2 id="sheet-title" class="sheet-title">GPay SMS Auto-Log</h2>
      <span style="width:52px;"></span>
    </div>
    <div class="sheet-body">
      <div class="sms-guide-card">
        <strong style="font-size:13px;">2-Minute iPhone Shortcuts Setup</strong>
        <div class="sms-guide-steps">
          <div class="sms-guide-step"><span class="sms-guide-num">1</span><span>Open <strong>Shortcuts</strong> → <strong>Automation</strong> → <strong>+</strong> → <strong>Message</strong>.</span></div>
          <div class="sms-guide-step"><span class="sms-guide-num">2</span><span>Set <em>Message Contains</em> to <code>debited</code> (or <code>UPI</code>) and pick <strong>Run Immediately</strong>.</span></div>
          <div class="sms-guide-step"><span class="sms-guide-num">3</span><span>Add action <strong>URL Encode</strong> with <em>Shortcut Input</em>.</span></div>
          <div class="sms-guide-step"><span class="sms-guide-num">4</span><span>Add action <strong>Open URLs</strong> and paste the link below:</span></div>
        </div>
        <code class="shortcut-code">${esc(automationUrl)}</code>
        <button type="button" class="btn btn-secondary btn-sm btn-block" data-action="copy-text" data-text="${esc(automationUrl)}">${icon('copy', 14)} Copy Automation URL</button>
      </div>

      <div class="field" style="gap:8px;">
        <div class="row-between" style="flex-wrap:wrap;gap:6px;">
          <span class="field-label" style="margin:0;">Paste or Test Bank Debit SMS</span>
          ${pendingLine}
        </div>
        <textarea id="sms-setup-textarea" class="upi-textarea" style="min-height:92px;" placeholder="Dear UPI user A/C X1234 debited by 85.00 on date 25Dec26 trf to MERCHANT Refno 635912345678. -SBI">${esc(s.testSmsText || '')}</textarea>
        <div class="grid-2">
          <button type="button" class="btn btn-primary btn-sm" data-action="sms-match-submit">${icon('zap', 13)} Auto-Match &amp; Log</button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="sms-match-simulate">Simulate ₹85 SMS</button>
        </div>
        ${s.lastResult ? `<div class="muted" style="font-size:12px;text-align:center;">${esc(s.lastResult)}</div>` : ''}
      </div>

      <div class="npci-note">Tap a <strong>Campus Store</strong> → enter exact ₹ inside GPay → the next bank debit SMS within <strong>20 min</strong> auto-logs under that store's name &amp; category with duplicate UPI Ref protection.</div>
    </div>
  `;
}

function renderSheet() {
  if (!ui.sheet) {
    sheetEl.innerHTML = '';
    return;
  }

  if (ui.sheet.type === 'sms-setup') {
    renderSmsSetupSheet();
    return;
  }

  if (ui.sheet.type === 'widgets') {
    renderWidgetSheet();
    return;
  }

  if (ui.sheet.type === 'pay') {
    renderPaySheet();
    return;
  }

  if (ui.sheet.type === 'shop-qr') {
    const q = ui.sheet;
    let qrSvg = '';
    try {
      qrSvg = renderQRSVG(q.payload, 224);
    } catch {
      qrSvg = '<div class="muted" style="font-size:12px;">QR payload too long to render.</div>';
    }
    sheetEl.innerHTML = `
      <div class="sheet-grab"></div>
      <div class="sheet-header">
        <button type="button" class="sheet-header-btn" data-action="close-sheet">Close</button>
        <h2 id="sheet-title" class="sheet-title">Saved Shop QR</h2>
        <span style="min-width:56px;"></span>
      </div>
      <div class="sheet-body">
        <div class="shop-qr-stage" id="shop-qr-stage">
          <div class="shop-qr-title">${esc(q.name)}</div>
          ${qrSvg}
          ${q.pa ? `<div class="shop-qr-vpa">${esc(q.pa)}</div>` : ''}
          <div style="font-size:11px;color:#6B6A66;">${q.isSigned ? 'Signed merchant QR (preserved verbatim)' : 'Standard UPI QR'} · Safe in Dark Mode</div>
        </div>
        <button type="button" class="btn btn-primary btn-block" style="min-height:48px;border-radius:999px;" data-action="shop-qr-download">${icon('download', 16)} Save QR Image for Gallery Scan</button>
        ${q.pa ? `<button type="button" class="btn btn-secondary btn-block btn-sm" style="min-height:44px;border-radius:999px;" data-action="pay-copy-pa" data-pa="${esc(q.pa)}">${icon('copy', 14)} Copy UPI ID (${esc(q.pa)})</button>` : ''}
        <div class="npci-note">In <strong>GPay / PhonePe / Paytm</strong>, tap <strong>Scan QR → Upload from gallery</strong> and select this saved image — works even on strict signed standees.</div>
      </div>
    `;
    return;
  }

  if (ui.sheet.type === 'sms-setup') {
    if (id === 'sms-setup-textarea') ui.sheet.testSmsText = e.target.value;
    return;
  }

  if (ui.sheet.type === 'upi') {
    renderUpiSheet();
    return;
  }

  if (ui.sheet.type === 'month') {
    const todayM = todayISO().slice(0, 7);
    const monthSet = new Set([
      prevMonthKey(state.activeMonth),
      state.activeMonth,
      nextMonthKey(state.activeMonth),
      todayM,
      ...(state.transactions || []).map((t) => String(t.date || '').slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m)),
    ]);
    const months = Array.from(monthSet).sort((a, b) => b.localeCompare(a));
    const counts = {};
    (state.transactions || []).forEach((t) => {
      const m = String(t.date || '').slice(0, 7);
      if (m) counts[m] = (counts[m] || 0) + 1;
    });
    sheetEl.innerHTML = `
      <div class="sheet-grab"></div>
      <div class="sheet-header">
        <button type="button" class="sheet-header-btn" data-action="close-sheet">Close</button>
        <h2 id="sheet-title" class="sheet-title">Select Month</h2>
        <span style="min-width:56px;"></span>
      </div>
      <div class="sheet-body">
        <div class="month-list">
          ${months.map((m) => {
            const c = counts[m] || 0;
            const isAct = m === state.activeMonth;
            const isNow = m === todayM ? ' · Current' : '';
            return `
              <button type="button" class="month-list-row${isAct ? ' active' : ''}" data-action="select-month" data-month="${esc(m)}">
                <span>${esc(formatMonthLabel(m))}${esc(isNow)}</span>
                <span class="muted num" style="font-size:12px;font-weight:500;">${c} ${c === 1 ? 'entry' : 'entries'}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
    return;
  }

  if (ui.sheet.type === 'settings') {
    const isCustomAllowance = state.allowance !== 15000 && state.allowance !== 20000;
    const showCustom = ui.customAllowanceOpen || isCustomAllowance;
    const previewCaps = getBucketCaps(state.allowance, { parentsCoverProtein: Boolean(state.parentsCoverProtein) });
    const previewRF = getRingFenceTotal(previewCaps);
    const configured = isSyncConfigured(syncCfg);
    const syncLabel = !configured
      ? 'Local-only'
      : ui.syncStatus === 'synced'
        ? `Synced · ${formatSyncTime(syncCfg?.lastSyncAt)}`
        : ui.syncStatus === 'offline'
          ? 'Offline (will sync)'
          : 'Ready to sync';
    sheetEl.innerHTML = `
      <div class="sheet-grab"></div>
      <div class="sheet-header">
        <button type="button" class="sheet-header-btn" data-action="close-sheet">Close</button>
        <h2 id="sheet-title" class="sheet-title">Settings &amp; Sync</h2>
        <button type="button" class="sync-pill" data-action="open-cloud-sheet" style="min-height:36px;">
          <span class="sync-dot ${syncDotClass()}"></span><span>${esc(syncLabel)}</span>
        </button>
      </div>
      <div class="sheet-body">
        <div class="settings-row">
          <div class="row-between">
            <span class="field-label">Monthly Allowance</span>
            <span class="muted num privacy-val" style="font-size:11.5px;">Ring-fence ${esc(formatINR(previewRF))}</span>
          </div>
          <div class="segmented" role="group" aria-label="Monthly allowance">
            <button type="button" class="seg-btn${state.allowance === 15000 && !ui.customAllowanceOpen ? ' active' : ''}" data-action="set-allowance" data-amount="15000">₹15,000</button>
            <button type="button" class="seg-btn${state.allowance === 20000 && !ui.customAllowanceOpen ? ' active' : ''}" data-action="set-allowance" data-amount="20000">₹20,000</button>
            <button type="button" class="seg-btn${showCustom ? ' active' : ''}" data-action="open-custom-allowance">Custom</button>
          </div>
          ${showCustom ? `
            <div class="tag-input-row mt-8">
              <input id="custom-allowance-input" type="number" inputmode="numeric" min="500" step="100" class="input num" placeholder="Enter allowance (₹)" value="${esc(ui.customAllowanceDraft || state.allowance)}">
              <button type="button" class="btn btn-primary btn-sm" data-action="apply-custom-allowance">Apply</button>
            </div>
            <div class="muted num privacy-val" style="font-size:11.5px;">
              Parties ${esc(formatINR(previewCaps.parties))} · Campus ${esc(formatINR(previewCaps.campus))} · SDA ${esc(formatINR(previewCaps.sda))} · Wishlist ${esc(formatINR(previewCaps.wishlist))}
            </div>
          ` : ''}
        </div>

        <div class="settings-row">
          <span class="field-label">Appearance</span>
          <div class="segmented" role="group" aria-label="Theme preference">
            <button type="button" class="seg-btn${state.theme === 'auto' ? ' active' : ''}" data-action="set-theme" data-theme="auto">Auto</button>
            <button type="button" class="seg-btn${state.theme === 'light' ? ' active' : ''}" data-action="set-theme" data-theme="light">Light</button>
            <button type="button" class="seg-btn${state.theme === 'dark' ? ' active' : ''}" data-action="set-theme" data-theme="dark">Dark</button>
          </div>
        </div>

        <div class="settings-row">
          <span class="field-label">Campus Stores &amp; SMS Auto-Log</span>
          <div class="grid-2">
            <button type="button" class="btn btn-secondary btn-sm" data-action="open-store-directory">${icon('qr', 15)} Campus Stores</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="open-sms-setup">${icon('zap', 15)} SMS Setup</button>
          </div>
        </div>

        <div class="settings-row">
          <span class="field-label">Lock Screen &amp; Home Widgets (Zero-SMS)</span>
          <button type="button" class="btn btn-primary btn-sm btn-block" data-action="open-widget-sheet">${icon('layout', 15)} Set Up Lock Screen &amp; Widgets</button>
        </div>

        <div class="settings-row">
          <span class="field-label">Private GitHub Repo Sync (money-os-data)</span>
          <div class="grid-2">
            <button type="button" class="btn btn-secondary btn-sm" data-action="open-upi-sheet">${icon('file-text', 15)} Manual Paste / CSV</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="${configured ? 'cloud-sync-now' : 'open-cloud-sheet'}">${icon(configured ? 'refresh' : 'cloud', 15)} ${configured ? 'Sync Now' : 'Cloud Sync'}</button>
          </div>
        </div>

        <div class="settings-row">
          <span class="field-label">Backup &amp; Restore</span>
          <div class="grid-2">
            <button type="button" class="btn btn-secondary btn-sm" data-action="export-json">${icon('download', 15)} Export JSON</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="import-json">${icon('upload', 15)} Import JSON</button>
          </div>
        </div>

        <div class="settings-row">
          <span class="field-label">Data Reset</span>
          <div class="grid-2">
            <button type="button" class="btn btn-secondary btn-sm" data-action="load-sample">${icon('rotate', 15)} Load Sample</button>
            <button type="button" class="btn btn-danger btn-sm" data-action="clear-all">${icon('trash', 15)} Clear All (₹0)</button>
          </div>
        </div>

        <div class="card-muted">
          <div class="card-title mb-8">Add to iPhone Home Screen</div>
          <div class="install-steps">
            <div class="install-step"><span class="install-num">1</span><span>Open Money OS in <strong>Safari</strong> on iPhone.</span></div>
            <div class="install-step"><span class="install-num">2</span><span>Tap the <strong>Share</strong> icon in the bottom toolbar.</span></div>
            <div class="install-step"><span class="install-num">3</span><span>Choose <strong>Add to Home Screen</strong> for full-screen offline use.</span></div>
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (ui.sheet.type === 'parent-edit') {
    const pe = ui.sheet;
    sheetEl.innerHTML = `
      <div class="sheet-grab"></div>
      <div class="sheet-header">
        <button type="button" class="sheet-header-btn" data-action="close-sheet">Cancel</button>
        <h2 id="sheet-title" class="sheet-title">Edit Parent Item</h2>
        <span style="min-width:56px;"></span>
      </div>
      <form id="parent-edit-form" class="sheet-body">
        <div class="field">
          <label class="field-label" for="pe-name">Item Name</label>
          <input id="pe-name" type="text" class="input" value="${esc(pe.name)}" required>
        </div>
        <div class="grid-2">
          <div class="field">
            <label class="field-label" for="pe-cat">Category</label>
            <select id="pe-cat" class="select">
              ${['Nutrition', 'Essentials', 'Academics', 'Gear'].map((cat) => `<option value="${cat}"${pe.category === cat ? ' selected' : ''}>${cat}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="pe-cost">Est. ₹</label>
            <input id="pe-cost" type="number" inputmode="numeric" min="0" class="input num" value="${esc(pe.estCost)}">
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="pe-note">Note (optional)</label>
          <input id="pe-note" type="text" class="input" value="${esc(pe.note)}">
        </div>
        <button type="submit" class="btn btn-primary btn-block mt-8">Save Changes</button>
        <button type="button" class="btn btn-danger btn-block btn-sm" data-action="pa-delete" data-id="${esc(pe.id)}">${icon('trash', 15)} Delete Item</button>
      </form>
    `;
    return;
  }

  if (ui.sheet.type === 'wishlist') {
    sheetEl.innerHTML = `
      <div class="sheet-grab"></div>
      <div class="sheet-header">
        <button type="button" class="sheet-header-btn" data-action="close-sheet">Cancel</button>
        <h2 id="sheet-title" class="sheet-title">Add Wishlist Item</h2>
        <button type="button" class="sheet-header-btn primary" data-action="save-wishlist">Save</button>
      </div>
      <div class="sheet-body">
        <div class="field">
          <label class="field-label" for="wl-name">Item Name</label>
          <input id="wl-name" type="text" class="input" placeholder="e.g. Mechanical Keyboard" value="${esc(ui.sheet.name)}" autocomplete="off">
        </div>
        <div class="grid-2">
          <div class="field">
            <label class="field-label" for="wl-target">Target Price (₹)</label>
            <input id="wl-target" type="number" inputmode="numeric" min="1" class="input num" placeholder="5000" value="${esc(ui.sheet.target)}">
          </div>
          <div class="field">
            <label class="field-label" for="wl-allocated">Already Saved (₹)</label>
            <input id="wl-allocated" type="number" inputmode="numeric" min="0" class="input num" placeholder="0" value="${esc(ui.sheet.allocated)}">
          </div>
        </div>
      </div>
      <div class="sheet-footer">
        <button type="button" class="btn btn-primary btn-block" data-action="save-wishlist">Add to Wishlist</button>
      </div>
    `;
    return;
  }

  const s = ui.sheet;
  const isEdit = Boolean(s.editId);
  const amtNum = Math.round(Number(s.amount) || 0);
  const ctaLabel = isEdit ? `Update ${amtNum > 0 ? formatINR(amtNum) : 'Expense'}` : `Log ${amtNum > 0 ? formatINR(amtNum) : 'Expense'}`;

  const presetsHtml = QUICK_PRESETS.map((p) => `
    <button type="button" class="preset-chip${s.selectedPresetId === p.id ? ' selected' : ''}" data-action="sheet-preset" data-preset="${esc(p.id)}">
      <span class="preset-chip-name">${esc(p.label)}</span>
      <span class="preset-chip-price">${esc(formatINR(p.amount))}</span>
    </button>
  `).join('');

  const bucketsHtml = BUCKETS.map((b) => `
    <button type="button" class="bucket-chip${s.bucketId === b.id ? ' active' : ''}" data-action="sheet-bucket" data-bucket="${esc(b.id)}">
      ${icon(bucketIconName(b.id), 14)}
      <span>${esc(b.shortName)}</span>
    </button>
  `).join('');

  const mergedTags = [...SMART_TAGS];
  for (const t of s.tags) {
    if (!mergedTags.includes(t)) mergedTags.unshift(t);
  }
  const tagsHtml = mergedTags.slice(0, 22).map((t) => {
    const active = s.tags.includes(t);
    return `<button type="button" class="tag-chip${active ? ' active' : ''}" data-action="sheet-toggle-tag" data-tag="${esc(t)}">${esc(t)}</button>`;
  }).join('');

  sheetEl.innerHTML = `
    <div class="sheet-grab"></div>
    <div class="sheet-header">
      <button type="button" class="sheet-header-btn" data-action="close-sheet">Cancel</button>
      <h2 id="sheet-title" class="sheet-title">${isEdit ? 'Edit Expense' : 'Quick Log'}</h2>
      <button type="button" class="sheet-header-btn primary" data-action="save-tx">Save</button>
    </div>
    <div class="sheet-body">
      ${!isEdit ? `
        <div class="field">
          <span class="field-label">2-Tap IITD Presets</span>
          <div class="preset-grid">${presetsHtml}</div>
        </div>
      ` : ''}

      <div class="field">
        <span class="field-label">Amount</span>
        <div class="amount-stepper">
          <button type="button" class="stepper-btn" data-action="sheet-step" data-delta="-50">−50</button>
          <div class="amount-input-wrap">
            <span class="amount-input-cur">₹</span>
            <input id="tx-amount" type="number" inputmode="numeric" min="1" step="1" class="amount-input" placeholder="0" value="${esc(s.amount)}" style="${amountInputStyle(s.amount)}">
          </div>
          <button type="button" class="stepper-btn" data-action="sheet-step" data-delta="50">+50</button>
        </div>
      </div>

      <div class="field">
        <span class="field-label">Bucket</span>
        <div class="chip-wrap">${bucketsHtml}</div>
      </div>

      <div class="field">
        <label class="field-label" for="tx-note">Note</label>
        <input id="tx-note" type="text" class="input" placeholder="e.g. Night Mess paneer roll" value="${esc(s.note)}" autocomplete="off">
      </div>

      <div class="field">
        <span class="field-label">Smart Tags</span>
        <div class="chip-wrap">${tagsHtml}</div>
        <div class="tag-input-row mt-8">
          <input id="tx-custom-tag" type="text" class="input" placeholder="Custom tag (e.g. exam-week)" value="${esc(s.customTag)}" autocomplete="off">
          <button type="button" class="btn btn-secondary btn-sm" data-action="sheet-add-tag">${icon('plus', 15)} Add</button>
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="tx-date">Date</label>
        <input id="tx-date" type="date" class="input num" value="${esc(s.date)}">
      </div>

      ${isEdit ? (() => {
        const liveTx = (state.transactions || []).find((t) => t.id === s.editId);
        const refunds = Array.isArray(liveTx?.refunds) ? liveTx.refunds : [];
        const refundedSum = liveTx ? getRefundedTotal(liveTx) : 0;
        const grossAmt = liveTx ? Math.round(Number(liveTx.amount) || 0) : amtNum;
        const netLeft = Math.max(0, grossAmt - refundedSum);
        return `
          <div class="refund-section">
            <div class="row-between">
              <span class="field-label" style="margin:0;">Repayments &amp; Refunds</span>
              <span class="muted num" style="font-size:11px;">
                <span class="privacy-val">${esc(formatINR(grossAmt))}</span> − <span class="sage privacy-val">${esc(formatINR(refundedSum))}</span> = <strong class="ink privacy-val">${esc(formatINR(netLeft))}</strong>
              </span>
            </div>
            ${refunds.length ? `
              <div>
                ${refunds.map((ref) => `
                  <div class="refund-row">
                    <div style="min-width:0;">
                      <strong style="font-size:12.5px;">${esc(ref.from || 'Refund')}</strong>
                      <span class="muted num" style="font-size:11px;"> · ${esc(ref.date || '')}</span>
                    </div>
                    <div class="row" style="gap:6px;flex-shrink:0;">
                      <span class="sage num privacy-val" style="font-weight:650;">+${esc(formatINR(ref.amount))}</span>
                      <button type="button" class="icon-btn" style="min-width:28px;min-height:28px;width:28px;height:28px;" data-action="refund-delete" data-tx-id="${esc(s.editId)}" data-refund-id="${esc(ref.id)}" aria-label="Remove refund from ${esc(ref.from || 'Refund')}">${icon('trash', 13)}</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : `<div class="muted" style="font-size:11.5px;">Split back by friends or Swiggy refund? Link it to net your true spend.</div>`}
            ${netLeft > 0 ? `
              <div class="refund-form">
                <input id="refund-amt-input" type="number" inputmode="numeric" min="1" max="${netLeft}" class="input num" placeholder="₹ amt" value="">
                <input id="refund-from-input" type="text" class="input" placeholder="From (e.g. Kabir / Swiggy)" value="" autocomplete="off">
                <button type="button" class="btn btn-primary btn-sm" data-action="refund-add" data-tx-id="${esc(s.editId)}">Link</button>
              </div>
            ` : `<div class="sage" style="font-size:11.5px;font-weight:600;">Fully reimbursed (net ₹0).</div>`}
          </div>
        `;
      })() : ''}
    </div>
    <div class="sheet-footer">
      <button type="button" id="sheet-cta-btn" class="btn btn-primary btn-block" data-action="save-tx">${esc(ctaLabel)}</button>
      ${isEdit ? `<button type="button" class="btn btn-danger btn-block btn-sm" data-action="delete-tx">${icon('trash', 15)} Delete Expense</button>` : ''}
    </div>
  `;
}

// ============================================================================
// Mutations & Helpers
// ============================================================================

function syncKeypadTrayLive() {
  const slider = document.getElementById('kp-amt-slider');
  const sliderValEl = document.getElementById('kp-slider-val');
  const amt = ui.kpTrayTotal;
  const clampedSlider = Math.min(1500, Math.max(0, amt));
  if (slider) slider.value = String(clampedSlider);
  if (sliderValEl) sliderValEl.textContent = formatINR(clampedSlider);

  const section = getActiveKeypadSection();
  const inlineInput = document.getElementById('zen-pad-inline-input');
  if (inlineInput && document.activeElement !== inlineInput) {
    inlineInput.value = amt > 0 ? String(amt) : '';
  }
  const clearWrap = document.getElementById('zen-pad-clear-wrap');
  if (clearWrap) {
    clearWrap.innerHTML = amt > 0
      ? `<button type="button" class="v10-clear-pill" data-action="kp-tray-clear" aria-label="Clear amount">Clear</button>`
      : '';
  }
  const noteEl = document.getElementById('zen-pad-note');
  if (noteEl) {
    const hint = getPadNoteHint(section, amt);
    noteEl.textContent = hint;
    noteEl.classList.toggle('hidden', !hint);
  }
  const logBtn = document.getElementById('zen-cta-log-btn');
  if (logBtn) logBtn.textContent = getPadLogLabel(section, amt);
}

function commitInlinePadAmt() {
  if (!ui.kpEditingAmt) return;
  ui.kpEditingAmt = false;
  const slot = document.getElementById('zen-pad-amt-slot');
  if (!slot) return;
  const amt = ui.kpTrayTotal;
  const padAmtStr = formatINR(amt);
  const digitRollHtml = renderDigitRoll(padAmtStr, ui.prevPadAmtStr);
  ui.prevPadAmtStr = padAmtStr;
  slot.innerHTML = `<button type="button" class="zen-pad-amt-btn zen-pad-amt${amt === 0 ? ' is-zero' : ''}" id="zen-pad-amt" data-action="kp-edit-amt" aria-label="Tap to type exact amount">${digitRollHtml}</button>`;
  syncKeypadTrayLive();
}

function addCustomTagToSheet() {
  if (!ui.sheet || ui.sheet.type !== 'tx') return;
  const input = document.getElementById('tx-custom-tag');
  const raw = input ? input.value : ui.sheet.customTag;
  const norm = normalizeTag(raw);
  if (!norm) return;
  if (!ui.sheet.tags.includes(norm)) ui.sheet.tags.push(norm);
  ui.sheet.customTag = '';
  renderSheet();
}

function saveTxFromSheet() {
  if (!ui.sheet || ui.sheet.type !== 'tx') return;
  const s = ui.sheet;
  const amount = Math.round(Number(s.amount) || 0);
  if (amount <= 0) {
    showToast('Enter an amount greater than ₹0');
    const el = document.getElementById('tx-amount');
    if (el) el.focus();
    return;
  }
  if (s.customTag && s.customTag.trim()) {
    const norm = normalizeTag(s.customTag);
    if (norm && !s.tags.includes(norm)) s.tags.push(norm);
  }
  const prevSnapshot = cloneState(state);
  const bucket = BUCKET_MAP[s.bucketId] || BUCKET_MAP.campus;
  const note = String(s.note || '').trim() || bucket.shortName;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? s.date : todayISO();

  if (s.editId) {
    commitState(updateTransaction(state, s.editId, { amount, bucketId: bucket.id, note, tags: s.tags, date }));
    closeSheet();
    render();
    showToast(`Updated ${note} · ${formatINR(amount)}`);
  } else {
    commitState(addTransaction(state, { amount, bucketId: bucket.id, note, tags: s.tags, date, unsorted: s.unsorted, source: s.source || 'manual' }));
    closeSheet();
    render();
    showToast(`Logged ${note} · ${formatINR(amount)}`, () => {
      commitState(prevSnapshot);
      render();
      showToast('Entry undone');
    });
  }
}

function saveWishlistFromSheet() {
  if (!ui.sheet || ui.sheet.type !== 'wishlist') return;
  const name = String(ui.sheet.name || '').trim();
  const target = Math.round(Number(ui.sheet.target) || 0);
  const allocated = Math.max(0, Math.round(Number(ui.sheet.allocated) || 0));
  if (!name || target <= 0) {
    showToast('Enter an item name and target price');
    return;
  }
  commitState({
    ...state,
    wishlistItems: [
      { id: makeId('wl'), name, target, allocated: Math.min(allocated, target), bought: false, updatedAt: new Date().toISOString() },
      ...state.wishlistItems,
    ],
  });
  closeSheet();
  render();
  showToast(`Added ${name}`);
}

function importParsedUpiItems(items) {
  const chosen = (items || []).filter((it) => it && it.amount > 0);
  if (!chosen.length) return 0;
  let next = state;
  for (const item of chosen) {
    if (item.yuluTopUp && item.bucketId === 'commute') {
      next = topUpYuluWallet(next, item.amount, item.date, {
        note: item.note || 'Yulu Wallet Top-Up',
        tags: item.tags || ['#yulu', '#commute', '#upi'],
        upiRef: item.upiRef || null,
        source: item.source || 'upi-sms',
      });
    } else {
      next = addTransaction(next, {
        amount: item.amount,
        bucketId: item.bucketId,
        note: item.note || item.merchant || 'UPI Payment',
        tags: item.tags || ['#upi'],
        date: item.date,
        upiRef: item.upiRef || null,
        source: item.source || 'upi-sms',
      });
    }
  }
  commitState(next);
  return chosen.length;
}

function copyToClipboard(text, successMsg) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showToast(successMsg),
      () => showToast('Copy blocked — select text manually')
    );
  } else {
    showToast('Copy unavailable in this browser');
  }
}

function applyParentsCoverProteinToggle() {
  const nextFlag = !state.parentsCoverProtein;
  const mk = state.activeMonth;
  const ensured = ensureMonth(state, mk);
  const rf = ensured.ringFence[mk];
  const nextCaps = getBucketCaps(ensured.allowance, { parentsCoverProtein: nextFlag });

  let wishlistPool = ensured.wishlistPool || 0;
  let bufferBalance = ensured.bufferBalance || 0;
  const nextRF = { ...rf, credited: { ...rf.credited } };

  // Track exact clamped applied delta so round-trip toggling has zero drift
  if (rf.wishlist) {
    const prevCredited = rf.credited.wishlist || 0;
    const delta = nextCaps.wishlist - prevCredited;
    const nextPool = Math.max(0, wishlistPool + delta);
    const applied = nextPool - wishlistPool;
    wishlistPool = nextPool;
    nextRF.credited.wishlist = prevCredited + applied;
  }
  if (rf.buffer) {
    const prevCredited = rf.credited.buffer || 0;
    const delta = nextCaps.buffer - prevCredited;
    const nextBuf = Math.max(0, bufferBalance + delta);
    const applied = nextBuf - bufferBalance;
    bufferBalance = nextBuf;
    nextRF.credited.buffer = prevCredited + applied;
  }

  commitState({
    ...ensured,
    parentsCoverProtein: nextFlag,
    wishlistPool,
    bufferBalance,
    ringFence: { ...ensured.ringFence, [mk]: nextRF },
    updatedAt: new Date().toISOString(),
  });
}

// ============================================================================
// Event Delegation
// ============================================================================

document.addEventListener('click', async (e) => {
  const tabBtn = e.target.closest('.tab-btn[data-tab]');
  if (tabBtn) {
    stopScanCamera();
    ui.kpEditingAmt = false;
    ui.tab = tabBtn.dataset.tab;
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  if (e.target.closest('#fab-add')) {
    if (ui.tab === 'today') {
      ui.kpEditingAmt = false;
      openPaySheet(null, 'scan', true);
    } else {
      openNewTxSheet();
    }
    return;
  }

  if (e.target === sheetBackdrop) {
    closeSheet();
    return;
  }

  const dayGroup = e.target.closest('[data-chart-day]');
  if (dayGroup) {
    ui.activeDayIdx = Number(dayGroup.dataset.chartDay);
    render();
    return;
  }
  const weekGroup = e.target.closest('[data-chart-week]');
  if (weekGroup) {
    ui.activeWeekIdx = Number(weekGroup.dataset.chartWeek);
    render();
    return;
  }

  const tagBar = e.target.closest('[data-filter-tag]');
  if (tagBar) {
    ui.filterTag = normalizeTag(tagBar.dataset.filterTag);
    ui.tab = 'log';
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
    return;
  }

  const sankeyNodeEl = e.target.closest('[data-sankey-node]');
  if (sankeyNodeEl) {
    const nodeId = sankeyNodeEl.dataset.sankeyNode;
    ui.activeSankeyNode = ui.activeSankeyNode === nodeId ? null : nodeId;
    render();
    return;
  }

  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) {
    const amtWrap = e.target.closest('.amount-input-wrap');
    if (amtWrap) {
      const targetInput = amtWrap.querySelector('input');
      if (targetInput && document.activeElement !== targetInput) {
        targetInput.focus();
      }
    }
    return;
  }
  const action = actionEl.dataset.action;

  switch (action) {
    case 'toggle-privacy': {
      state = { ...state, privacyMode: !state.privacyMode };
      saveState(state);
      applyPrivacyMode();
      render();
      break;
    }

    case 'refund-add': {
      const txId = actionEl.dataset.txId;
      const amtVal = Math.round(Number(document.getElementById('refund-amt-input')?.value) || 0);
      const fromVal = (document.getElementById('refund-from-input')?.value || '').trim() || 'Refund';
      if (amtVal <= 0) {
        showToast('Enter a valid refund amount');
        return;
      }
      const res = addTransactionRefund(state, txId, { amount: amtVal, from: fromVal, date: todayISO() });
      if (!res.ok) {
        showToast(res.error || 'Could not add refund');
        return;
      }
      commitState(res.state);
      renderSheet();
      render();
      scheduleCloudPush();
      showToast(`Linked ${formatINR(res.refund.amount)} back from ${res.refund.from}`);
      break;
    }

    case 'refund-delete': {
      const txId = actionEl.dataset.txId;
      const refundId = actionEl.dataset.refundId;
      const prev = cloneState(state);
      commitState(deleteTransactionRefund(state, txId, refundId));
      renderSheet();
      render();
      scheduleCloudPush();
      showToast('Refund removed', () => {
        commitState(prev);
        if (ui.sheet?.type === 'tx') renderSheet();
        render();
      });
      break;
    }

    case 'toast-undo': {
      const fn = ui.lastUndo;
      ui.lastUndo = null;
      if (ui.toastTimer) clearTimeout(ui.toastTimer);
      toastWrap.innerHTML = '';
      if (fn) fn();
      break;
    }

    case 'prev-month': {
      ui.activeDayIdx = -1;
      ui.activeWeekIdx = -1;
      commitState({ ...state, activeMonth: prevMonthKey(state.activeMonth) });
      render();
      break;
    }

    case 'next-month': {
      ui.activeDayIdx = -1;
      ui.activeWeekIdx = -1;
      commitState({ ...state, activeMonth: nextMonthKey(state.activeMonth) });
      render();
      break;
    }

    case 'open-month-sheet':
      openMonthSheet();
      break;

    case 'select-month': {
      const targetMonth = actionEl.dataset.month;
      if (targetMonth && /^\d{4}-\d{2}$/.test(targetMonth)) {
        ui.activeDayIdx = -1;
        ui.activeWeekIdx = -1;
        ui.triageIndex = 0;
        commitState({ ...state, activeMonth: targetMonth });
        closeSheet();
        render();
      }
      break;
    }

    case 'open-settings-sheet':
    case 'jump-allowance':
      openSettingsSheet();
      break;

    case 'goto-log':
      ui.tab = 'log';
      render();
      window.scrollTo({ top: 0, behavior: 'auto' });
      break;

    case 'goto-triage':
      ui.tab = 'log';
      render();
      requestAnimationFrame(() => {
        const card = document.getElementById('triage-card');
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      break;

    case 'open-upi-sheet':
      openUpiSheet('', 'parse');
      break;

    case 'open-cloud-sheet':
      openUpiSheet('', 'cloud');
      break;

    case 'open-pay-sheet':
      ui.kpEditingAmt = false;
      openPaySheet(actionEl.dataset.app || null, 'scan', true);
      break;

    case 'open-scan-pay':
      ui.kpEditingAmt = false;
      openPaySheet(null, 'scan', true);
      break;

    case 'open-store-directory':
      ui.kpEditingAmt = false;
      openPaySheet(null, 'directory', false);
      break;

    case 'open-sms-setup':
      openSmsSetupSheet('');
      break;

    case 'store-load-preset': {
      const targetCampus = actionEl.dataset.campus || DEFAULT_CAMPUS_ID;
      commitState(loadCampusPreset(state, targetCampus));
      renderSheet();
      render();
      scheduleCloudPush();
      showToast(`Loaded ${targetCampus.toUpperCase()} campus preset`);
      break;
    }

    case 'store-quick-pay': {
      const store = (state.stores || []).find((st) => st.id === actionEl.dataset.id);
      if (!store) return;
      const isReady = Boolean(store.upiUriRaw || (store.vpa && store.vpa.trim()));
      if (!isReady) {
        openPaySheet(null, 'directory', false);
        ui.sheet.formOpen = true;
        ui.sheet.editPayeeId = store.id;
        ui.sheet.draftQr = store.upiUriRaw || '';
        ui.sheet.draftName = store.name || '';
        ui.sheet.draftPa = store.vpa || '';
        ui.sheet.draftPn = store.payeeName || store.name || '';
        ui.sheet.draftBucket = store.category || 'campus';
        ui.sheet.draftTags = (store.tags || []).join(', ');
        ui.sheet.draftAliases = (store.smsAliases || []).join(', ');
        ui.sheet.draftRawParams = { ...(store.rawParams || {}) };
        renderSheet();
        showToast(`Upload QR photo for ${store.name}`);
        return;
      }
      const appKey = getPreferredPayApp();
      const appLabel = getPayAppLabel(appKey);
      commitState(createPendingStoreIntent(state, store, { app: appKey, nowMs: Date.now(), ttlMs: PENDING_PAYMENT_TTL_MS }));
      ui.pendingManualOpen = false;
      const handoffUrl = buildStoreHandoffURL(store, { app: appKey, amount: 0 });
      closeSheet();
      render();
      scheduleCloudPush();
      showToast(`Opening ${appLabel} for ${store.name} — enter ₹ in ${appLabel}`);
      launchUpiApp(handoffUrl);
      break;
    }

    case 'store-show-qr': {
      const store = (state.stores || []).find((st) => st.id === actionEl.dataset.id);
      if (!store) return;
      openShopQrSheet({
        name: store.name,
        pa: store.vpa || '',
        pn: store.payeeName || store.name,
        rawQr: store.upiUriRaw || '',
        rawParams: store.rawParams || {},
      });
      break;
    }

    case 'store-edit': {
      const store = (state.stores || []).find((st) => st.id === actionEl.dataset.id);
      if (!store || !ui.sheet || ui.sheet.type !== 'pay') return;
      ui.sheet.formOpen = true;
      ui.sheet.editPayeeId = store.id;
      ui.sheet.batchMode = false;
      ui.sheet.draftQr = store.upiUriRaw || '';
      ui.sheet.draftName = store.name || '';
      ui.sheet.draftPa = store.vpa || '';
      ui.sheet.draftPn = store.payeeName || store.name || '';
      ui.sheet.draftBucket = store.category || 'campus';
      ui.sheet.draftTags = (store.tags || []).join(', ');
      ui.sheet.draftAliases = (store.smsAliases || []).join(', ');
      ui.sheet.draftRawParams = { ...(store.rawParams || {}) };
      ui.sheet.cameraMsg = '';
      renderSheet();
      break;
    }

    case 'store-delete': {
      const prev = cloneState(state);
      commitState(deleteStore(state, actionEl.dataset.id));
      renderSheet();
      render();
      scheduleCloudPush();
      showToast('Store removed', () => {
        commitState(prev);
        if (ui.sheet?.type === 'pay') renderSheet();
        render();
      });
      break;
    }

    case 'pending-manual-toggle': {
      ui.pendingManualOpen = !ui.pendingManualOpen;
      render();
      if (ui.pendingManualOpen) {
        const inp = document.getElementById('pending-manual-amt');
        if (inp) inp.focus();
      }
      break;
    }

    case 'pending-confirm-manual': {
      const amt = Math.round(Number(document.getElementById('pending-manual-amt')?.value) || 0);
      if (amt <= 0) {
        showToast('Enter a valid amount');
        return;
      }
      const prev = cloneState(state);
      const { state: nextState, tx } = confirmPendingPayment(state, new Date(), amt);
      if (!tx) {
        showToast('Could not log payment');
        return;
      }
      ui.pendingManualOpen = false;
      commitState(nextState);
      render();
      scheduleCloudPush();
      showToast(`Logged ${formatINR(tx.amount)} at ${tx.note}`, () => {
        commitState(prev);
        render();
      });
      break;
    }

    case 'sms-match-simulate': {
      if (!ui.sheet || ui.sheet.type !== 'sms-setup') return;
      const randRef = `6359${String(Math.floor(10000000 + Math.random() * 89999999))}`;
      const sample = `Dear UPI user A/C X1234 debited by 85.00 on date 25Dec26 trf to CAMPUS SHOP Refno ${randRef}. -SBI`;
      ui.sheet.testSmsText = sample;
      const parsed = parseExpenseSMS(sample, new Date());
      const prev = cloneState(state);
      const res = ingestExpenseSmsWithPendingMatch(state, parsed, { nowMs: Date.now(), ttlMs: PENDING_PAYMENT_TTL_MS });
      ui.sheet.lastResult = res.toast;
      if (res.ok) {
        commitState(res.state);
        render();
        scheduleCloudPush();
        showToast(res.toast, () => {
          commitState(prev);
          render();
        });
      } else {
        showToast(res.toast);
      }
      renderSheet();
      break;
    }

    case 'sms-match-submit': {
      if (!ui.sheet || ui.sheet.type !== 'sms-setup') return;
      const raw = (document.getElementById('sms-setup-textarea')?.value || ui.sheet.testSmsText || '').trim();
      ui.sheet.testSmsText = raw;
      if (!raw) {
        showToast('Paste a bank debit SMS first');
        return;
      }
      const parsed = parseExpenseSMS(raw, new Date());
      const prev = cloneState(state);
      const res = ingestExpenseSmsWithPendingMatch(state, parsed, { nowMs: Date.now(), ttlMs: PENDING_PAYMENT_TTL_MS });
      ui.sheet.lastResult = res.toast;
      if (res.ok) {
        commitState(res.state);
        render();
        scheduleCloudPush();
        showToast(res.toast, () => {
          commitState(prev);
          render();
        });
      } else {
        showToast(res.toast);
      }
      renderSheet();
      break;
    }

    case 'pay-set-app': {
      const requested = actionEl.dataset.app;
      const appKey = PAY_APP_META[requested] ? requested : 'gpay';
      state = { ...state, preferredPayApp: appKey };
      saveState(state);
      if (ui.sheet?.type === 'pay') {
        ui.sheet.preferredApp = appKey;
        renderSheet();
      }
      break;
    }

    case 'pay-toggle-autolaunch': {
      state = { ...state, autoLaunchPayOnScan: Boolean(actionEl.checked) };
      saveState(state);
      break;
    }

    case 'pay-mode': {
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      stopScanCamera();
      ui.sheet.cameraActive = false;
      ui.sheet.batchMode = false;
      ui.sheet.mode = actionEl.dataset.mode === 'directory' ? 'directory' : 'scan';
      ui.sheet.cameraMsg = '';
      renderSheet();
      break;
    }

    case 'pay-batch-scan': {
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      ui.sheet.mode = 'directory';
      ui.sheet.batchMode = true;
      ui.sheet.formOpen = false;
      await startLiveQrScan();
      break;
    }

    case 'pay-photo-qr': {
      const inp = document.getElementById('qr-photo-input');
      if (inp) {
        inp.value = '';
        inp.click();
      }
      break;
    }

    case 'pay-toggle-paste': {
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      ui.sheet.pasteOpen = !ui.sheet.pasteOpen;
      renderSheet();
      if (ui.sheet.pasteOpen) {
        const el = document.getElementById('quick-qr-paste-input');
        if (el) el.focus();
      }
      break;
    }

    case 'pay-parse-paste': {
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      const val = (document.getElementById('quick-qr-paste-input')?.value || '').trim();
      if (!val) {
        showToast('Paste a upi://pay?... link or UPI ID');
        return;
      }
      handleDecodedUpiQR(val, false);
      break;
    }

    case 'pay-clear-scan': {
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      ui.sheet.scannedQR = null;
      ui.sheet.cameraLocked = false;
      ui.sheet.cameraMsg = '';
      renderSheet();
      break;
    }

    case 'pay-toggle-save-qr': {
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      ui.sheet.saveScannedCheck = Boolean(actionEl.checked);
      break;
    }

    case 'pay-save-qr-only': {
      if (!ui.sheet || ui.sheet.type !== 'pay' || !ui.sheet.scannedQR) return;
      const parsed = ui.sheet.scannedQR.parsed;
      const name = (document.getElementById('scan-new-name')?.value || ui.sheet.draftName || parsed.pn || parsed.pa.split('@')[0]).trim();
      const bucketId = document.getElementById('scan-new-bucket')?.value || ui.sheet.draftBucket || 'campus';
      const updated = upsertSavedPayee(state, {
        id: makeId('payee'),
        name,
        pa: parsed.pa,
        pn: parsed.pn || name,
        bucketId,
        tags: [...(ui.sheet.tags || [])],
        rawParams: parsed.rawParams || {},
        rawQr: parsed.rawQr || ui.sheet.draftQr || '',
        scannedAt: new Date().toISOString(),
      });
      commitState(updated);
      const saved = (state.savedPayees || []).find((p) => p.pa === parsed.pa && p.name === name) || state.savedPayees[0];
      if (saved) {
        ui.sheet.selectedPayeeId = saved.id;
        ui.sheet.scannedQR = { ...ui.sheet.scannedQR, matchedPayee: saved, isNew: false };
      }
      renderSheet();
      render();
      scheduleCloudPush();
      showToast(`Saved ${name} to Campus QRs`);
      break;
    }

    case 'pending-confirm': {
      const prev = cloneState(state);
      const { state: nextState, tx } = confirmPendingPayment(state);
      commitState(nextState);
      render();
      scheduleCloudPush();
      showToast(tx ? `Confirmed ${tx.note} · ${formatINR(tx.amount)}` : 'Confirmed payment', () => {
        commitState(prev);
        render();
      });
      break;
    }

    case 'pending-dismiss':
      ui.pendingManualOpen = false;
      commitState(cancelPendingPayment(state));
      render();
      showToast('Pending payment dismissed');
      break;

    // --- Pay & Regulars Half-Sheet ---
    case 'pay-select-payee': {
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      const payee = (state.savedPayees || []).find((p) => p.id === actionEl.dataset.id);
      if (!payee) return;
      if (ui.sheet.scannedQR?.parsed?.pa && ui.sheet.scannedQR.parsed.pa !== payee.pa) {
        ui.sheet.scannedQR = null;
      }
      ui.sheet.selectedPayeeId = payee.id;
      ui.sheet.bucketId = payee.bucketId;
      ui.sheet.tags = [...(payee.tags || [])];
      if (!ui.sheet.note || (state.savedPayees || []).some((p) => p.name === ui.sheet.note)) {
        ui.sheet.note = payee.name;
      }
      renderSheet();
      break;
    }

    case 'pay-open-add': {
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      ui.sheet.formOpen = true;
      ui.sheet.editPayeeId = null;
      ui.sheet.draftQr = '';
      ui.sheet.draftName = '';
      ui.sheet.draftPa = '';
      ui.sheet.draftPn = '';
      ui.sheet.draftBucket = ui.sheet.bucketId || 'campus';
      ui.sheet.draftTags = '';
      ui.sheet.draftRawParams = {};
      ui.sheet.cameraMsg = '';
      renderSheet();
      break;
    }

    case 'pay-edit-payee': {
      e.stopPropagation();
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      const payee = (state.savedPayees || []).find((p) => p.id === actionEl.dataset.id);
      if (!payee) return;
      ui.sheet.formOpen = true;
      ui.sheet.editPayeeId = payee.id;
      ui.sheet.batchMode = false;
      ui.sheet.draftQr = '';
      ui.sheet.draftName = payee.name;
      ui.sheet.draftPa = payee.pa || '';
      ui.sheet.draftPn = payee.pn || payee.name;
      ui.sheet.draftBucket = payee.bucketId || 'campus';
      ui.sheet.draftTags = (payee.tags || []).join(', ');
      ui.sheet.draftAliases = (payee.smsAliases || []).join(', ');
      ui.sheet.draftRawParams = { ...(payee.rawParams || {}) };
      ui.sheet.cameraMsg = '';
      renderSheet();
      break;
    }

    case 'pay-delete-payee': {
      e.stopPropagation();
      const prev = cloneState(state);
      commitState(deleteSavedPayee(state, actionEl.dataset.id));
      if (ui.sheet?.type === 'pay' && ui.sheet.selectedPayeeId === actionEl.dataset.id) {
        ui.sheet.selectedPayeeId = state.savedPayees[0]?.id || null;
      }
      renderSheet();
      showToast('Regular removed', () => {
        commitState(prev);
        if (ui.sheet?.type === 'pay') renderSheet();
        render();
      });
      break;
    }

    case 'pay-close-form':
      stopScanCamera();
      if (ui.sheet?.type === 'pay') {
        ui.sheet.formOpen = false;
        ui.sheet.cameraActive = false;
        renderSheet();
      }
      break;

    case 'pay-scan-qr': {
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      if (ui.sheet.cameraActive) {
        stopScanCamera();
        ui.sheet.cameraActive = false;
        renderSheet();
        return;
      }
      await startLiveQrScan();
      break;
    }

    case 'pay-step': {
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      const delta = Number(actionEl.dataset.delta) || 0;
      const nextAmt = Math.max(0, Math.round(Number(ui.sheet.amount) || 0) + delta);
      ui.sheet.amount = nextAmt > 0 ? nextAmt : '';
      const inp = document.getElementById('pay-amount-input');
      if (inp) {
        inp.value = ui.sheet.amount;
        syncAmountInputWidth(inp, ui.sheet.amount);
      }
      const suf = nextAmt > 0 ? ` ${formatINR(nextAmt)}` : '';
      const primaryBtn = document.getElementById('pay-primary-btn');
      if (primaryBtn) {
        const lbl = getPayAppLabel(getPreferredPayApp());
        primaryBtn.textContent = `Pay${suf} via ${lbl}`;
      }
      break;
    }

    case 'pay-copy-pa':
      copyToClipboard(actionEl.dataset.pa || '', 'Copied UPI ID — paste in PhonePe/GPay if NPCI blocks unsigned link');
      break;

    case 'pay-copy-open': {
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      const appKey = PAY_APP_META[actionEl.dataset.app] ? actionEl.dataset.app : getPreferredPayApp();
      const appLabel = getPayAppLabel(appKey);
      const scanned = ui.sheet.scannedQR;
      const payee = (state.savedPayees || []).find((p) => p.id === ui.sheet.selectedPayeeId) || null;
      const pa = scanned?.parsed?.pa || payee?.pa || '';
      const amount = Math.max(0, Math.round(Number(ui.sheet.amount) || 0));
      const note = String(ui.sheet.note || payee?.name || 'UPI Payment').trim();

      if (pa) {
        copyToClipboard(pa, `Copied ${pa} — paste inside ${appLabel}`);
      }
      if (amount > 0) {
        commitState(setPendingPayment(state, {
          amount,
          payeeName: payee?.name || scanned?.parsed?.pn || note,
          pa,
          bucketId: payee?.bucketId || ui.sheet.bucketId || 'campus',
          note,
          tags: payee?.tags?.length ? [...payee.tags] : [...(ui.sheet.tags || [])],
          app: appLabel,
        }));
      }
      const bareUrl = buildUpiPaymentURL({ app: appKey, pa: '' });
      closeSheet();
      render();
      launchUpiApp(bareUrl);
      break;
    }

    case 'pay-show-qr': {
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      const scanned = ui.sheet.scannedQR;
      const payee = (state.savedPayees || []).find((p) => p.id === ui.sheet.selectedPayeeId) || null;
      openShopQrSheet({
        name: scanned?.matchedPayee?.name || payee?.name || ui.sheet.draftName || scanned?.parsed?.pn || 'Campus Shop',
        pa: scanned?.parsed?.pa || payee?.pa || '',
        pn: scanned?.parsed?.pn || payee?.pn || '',
        rawQr: scanned?.parsed?.rawQr || payee?.rawQr || '',
        rawParams: scanned?.parsed?.rawParams || payee?.rawParams || {},
        amount: ui.sheet.amount,
      });
      break;
    }

    case 'pay-show-saved-qr': {
      const payee = (state.savedPayees || []).find((p) => p.id === actionEl.dataset.id);
      if (!payee) return;
      openShopQrSheet({
        name: payee.name,
        pa: payee.pa,
        pn: payee.pn,
        rawQr: payee.rawQr || '',
        rawParams: payee.rawParams || {},
        amount: ui.kpTrayTotal || 0,
      });
      break;
    }

    case 'shop-qr-download': {
      const stage = document.getElementById('shop-qr-stage');
      const svgEl = stage?.querySelector('svg');
      if (!svgEl || !ui.sheet || ui.sheet.type !== 'shop-qr') return;
      try {
        const xml = new XMLSerializer().serializeToString(svgEl);
        const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(svgBlob);
        const img = new Image();
        const titleText = ui.sheet.name || 'Campus Shop QR';
        const vpaText = ui.sheet.pa || '';
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 720;
          canvas.height = 820;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = '#141413';
          ctx.font = 'bold 34px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(titleText, 360, 72);
          ctx.drawImage(img, 80, 108, 560, 560);
          if (vpaText) {
            ctx.fillStyle = '#575652';
            ctx.font = '22px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.fillText(vpaText, 360, 728);
          }
          ctx.fillStyle = '#8E8D89';
          ctx.font = '18px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.fillText('Money OS · Scan via Gallery', 360, 774);
          URL.revokeObjectURL(url);
          canvas.toBlob((blob) => {
            if (!blob) return;
            const pngUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = pngUrl;
            a.download = `${titleText.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'shop'}-qr.png`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(pngUrl), 1500);
            showToast('Saved QR PNG — upload from gallery in GPay/PhonePe');
          }, 'image/png');
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          showToast('Could not export QR image');
        };
        img.src = url;
      } catch {
        showToast('Could not export QR image');
      }
      break;
    }

    case 'pay-launch': {
      if (!ui.sheet || ui.sheet.type !== 'pay') return;
      const requested = actionEl.dataset.app;
      const appKey = PAY_APP_META[requested] ? requested : getPreferredPayApp();
      const appLabel = getPayAppLabel(appKey);
      const scanned = ui.sheet.scannedQR;
      let payee = (state.savedPayees || []).find((p) => p.id === ui.sheet.selectedPayeeId) || null;
      const amount = Math.max(0, Math.round(Number(ui.sheet.amount) || 0));

      // Auto-save newly scanned Campus QR if toggle is checked
      if (scanned && !scanned.matchedPayee && ui.sheet.saveScannedCheck) {
        const parsed = scanned.parsed;
        const name = (document.getElementById('scan-new-name')?.value || ui.sheet.draftName || parsed.pn || parsed.pa.split('@')[0]).trim();
        const bucketId = document.getElementById('scan-new-bucket')?.value || ui.sheet.draftBucket || 'campus';
        const updated = upsertSavedPayee(state, {
          id: makeId('payee'),
          name,
          pa: parsed.pa,
          pn: parsed.pn || name,
          bucketId,
          tags: [...(ui.sheet.tags || [])],
          rawParams: parsed.rawParams || {},
          rawQr: parsed.rawQr || ui.sheet.draftQr || '',
          scannedAt: new Date().toISOString(),
        });
        commitState(updated);
        payee = (state.savedPayees || []).find((p) => p.pa === parsed.pa && p.name === name) || state.savedPayees[0] || null;
      }

      const pa = scanned?.parsed?.pa || payee?.pa || '';
      const pn = scanned?.parsed?.pn || payee?.pn || payee?.name || '';
      const rawParams = (scanned?.parsed?.rawParams && Object.keys(scanned.parsed.rawParams).length)
        ? scanned.parsed.rawParams
        : (payee?.rawParams || {});
      const rawQr = scanned?.parsed?.rawQr || payee?.rawQr || '';
      const note = String(ui.sheet.note || payee?.name || pn || 'UPI Payment').trim();

      // Save pendingPayment FIRST (even when amount === 0) so SMS auto-match & return banner survive iOS app switching!
      commitState(setPendingPayment(state, {
        storeId: payee?.id || null,
        storeName: payee?.name || pn || note,
        category: payee?.bucketId || ui.sheet.bucketId || 'campus',
        amount,
        payeeName: payee?.name || pn || note,
        pa,
        bucketId: payee?.bucketId || ui.sheet.bucketId || 'campus',
        note,
        tags: payee?.tags?.length ? [...payee.tags] : [...(ui.sheet.tags || [])],
        app: appLabel,
        status: 'awaiting_sms',
      }));

      const url = buildUpiPaymentURL({
        app: appKey,
        pa,
        pn,
        amount,
        note,
        rawParams,
        rawQr,
      });
      const signedIntact = hasSignedQrParam(rawQr);

      closeSheet();
      render();
      if (signedIntact && amount > 0) {
        showToast(`Opening signed QR untouched — enter ${formatINR(amount)} in ${appLabel}`);
      }
      launchUpiApp(url);
      break;
    }

    case 'start-fresh': {
      const prev = cloneState(state);
      commitState(createEmptyState(state.allowance));
      render();
      showToast('Started fresh at ₹0', () => {
        commitState(prev);
        render();
        showToast('Sample data restored');
      });
      break;
    }

    // --- Zen Progressive-Disclosure Toggles ---
    case 'zen-toggle-routines':
      ui.zenRoutinesOpen = !ui.zenRoutinesOpen;
      render();
      break;

    case 'zen-toggle-more':
      ui.zenMoreOpen = !ui.zenMoreOpen;
      render();
      break;

    case 'zen-toggle-pulse':
      ui.zenPulseOpen = !ui.zenPulseOpen;
      render();
      break;

    // --- Keypad Controls ---
    case 'kp-edit-amt': {
      ui.kpEditingAmt = true;
      const slot = document.getElementById('zen-pad-amt-slot');
      if (slot) {
        const val = ui.kpTrayTotal > 0 ? String(ui.kpTrayTotal) : '';
        slot.innerHTML = `<span class="zen-pad-inline-wrap"><span class="zen-pad-cur">₹</span><input id="zen-pad-inline-input" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" class="zen-pad-inline-input" placeholder="0" value="${esc(val)}" aria-label="Type exact amount"></span>`;
        const inp = document.getElementById('zen-pad-inline-input');
        if (inp) {
          inp.focus();
          if (val) {
            try { inp.select(); } catch {}
          }
        }
      }
      break;
    }

    case 'kp-tab': {
      ui.kpEditingAmt = false;
      ui.kpSection = actionEl.dataset.section || 'nightmess';
      ui.kpTrayTotal = 0;
      ui.kpTrayParts = [];
      render();
      break;
    }

    case 'kp-bracket': {
      ui.kpEditingAmt = false;
      const amt = Math.round(Number(actionEl.dataset.amount) || 0);
      if (amt <= 0) return;
      ui.kpTrayTotal += amt;
      ui.kpTrayParts.push(amt);
      render();
      break;
    }

    case 'kp-toggle-unsorted': {
      ui.kpUnsorted = !ui.kpUnsorted;
      render();
      break;
    }

    case 'kp-tray-clear': {
      ui.kpEditingAmt = false;
      ui.kpTrayTotal = 0;
      ui.kpTrayParts = [];
      ui.kpCustomTag = '';
      ui.kpUnsorted = false;
      render();
      const inp = document.getElementById('zen-pad-inline-input');
      if (inp) inp.focus();
      break;
    }

    case 'kp-tray-log': {
      ui.kpEditingAmt = false;
      if (ui.kpTrayTotal <= 0) {
        triggerPadShake();
        showToast('Tap +₹50 / +₹20 or pick a preset');
        return;
      }
      const section = getActiveKeypadSection();
      const total = ui.kpTrayTotal;
      const prev = cloneState(state);
      const rawExtra = ui.kpCustomTag.trim();
      const tags = ui.kpUnsorted ? ['#unsorted'] : [...(section.tags || [])];
      let note = ui.kpUnsorted ? `Random ${formatINR(total)}` : (section.note || section.label);

      if (rawExtra) {
        if (rawExtra.startsWith('#')) {
          const norm = normalizeTag(rawExtra);
          if (norm && !tags.includes(norm)) tags.push(norm);
        } else {
          note = rawExtra;
        }
      }

      commitState(addTransaction(state, {
        amount: total,
        bucketId: section.bucketId,
        note,
        tags,
        date: todayISO(),
        unsorted: ui.kpUnsorted,
      }));
      const wasUnsorted = ui.kpUnsorted;
      ui.kpTrayTotal = 0;
      ui.kpTrayParts = [];
      ui.kpCustomTag = '';
      ui.kpUnsorted = false;
      render();
      showToast(wasUnsorted ? `Dumped ${formatINR(total)} to Nightly Sort` : `Logged ${note} · ${formatINR(total)}`, () => {
        commitState(prev);
        render();
        showToast('Entry undone');
      });
      break;
    }

    case 'kp-item': {
      const sec = KEYPAD_SECTIONS.find((s) => s.id === actionEl.dataset.section);
      const item = sec?.items?.find((it) => it.id === actionEl.dataset.item);
      if (!item) return;
      const prev = cloneState(state);
      if (item.yuluRide) {
        commitState(logYuluRide(state, item.yuluRide));
        render();
        showToast(`Yulu ride −${formatINR(item.yuluRide)} (wallet only)`, () => {
          commitState(prev);
          render();
        });
      } else if (item.yuluTopUp) {
        commitState(topUpYuluWallet(state, item.yuluTopUp, todayISO(), {
          note: item.note,
          tags: [...(item.tags || ['#yulu', '#commute'])],
        }));
        render();
        showToast(`Yulu topped up ${formatINR(item.yuluTopUp)}`, () => {
          commitState(prev);
          render();
        });
      } else {
        const extraTags = [...(item.tags || [])];
        if (ui.kpCustomTag.trim().startsWith('#')) {
          const norm = normalizeTag(ui.kpCustomTag);
          if (norm && !extraTags.includes(norm)) extraTags.push(norm);
        }
        commitState(addTransaction(state, {
          amount: item.amount,
          bucketId: item.bucketId,
          note: item.note || item.label,
          tags: extraTags,
          date: todayISO(),
          unsorted: ui.kpUnsorted,
        }));
        ui.kpCustomTag = '';
        ui.kpUnsorted = false;
        render();
        showToast(`Logged ${item.label} · ${formatINR(item.amount)}`, () => {
          commitState(prev);
          render();
          showToast('Entry undone');
        });
      }
      break;
    }

    case 'yulu-topup': {
      const amt = Math.round(Number(actionEl.dataset.amount) || 500);
      const prev = cloneState(state);
      commitState(topUpYuluWallet(state, amt, todayISO()));
      render();
      showToast(`Yulu topped up ${formatINR(amt)}`, () => {
        commitState(prev);
        render();
      });
      break;
    }

    case 'yulu-ride': {
      const fare = Math.round(Number(actionEl.dataset.fare) || 20);
      if ((state.yuluWallet?.balance || 0) <= 0) {
        showToast('Yulu wallet is ₹0 — top up first');
        return;
      }
      const prev = cloneState(state);
      commitState(logYuluRide(state, fare));
      render();
      showToast(`Yulu ride −${formatINR(fare)} (wallet only)`, () => {
        commitState(prev);
        render();
      });
      break;
    }

    // --- Nightly Sort Queue (Triage) ---
    case 'triage-prev': {
      ui.triageIndex = Math.max(0, (Number(ui.triageIndex) || 0) - 1);
      render();
      break;
    }

    case 'triage-next': {
      const list = computeMonthMetrics(state, state.activeMonth).unsortedTxs || [];
      ui.triageIndex = Math.min(Math.max(0, list.length - 1), (Number(ui.triageIndex) || 0) + 1);
      render();
      break;
    }

    case 'triage-bucket': {
      const id = actionEl.dataset.id;
      const tx = (state.transactions || []).find((t) => t.id === id);
      if (!tx) return;
      const draft = getTriageDraft(tx);
      draft.bucketId = actionEl.dataset.bucket;
      render();
      break;
    }

    case 'triage-save': {
      const id = actionEl.dataset.id;
      const tx = (state.transactions || []).find((t) => t.id === id);
      if (!tx) return;
      const draft = getTriageDraft(tx);
      const prev = cloneState(state);
      const tags = (tx.tags || []).filter((t) => normalizeTag(t) !== '#unsorted');
      let note = draft.note || tx.note;
      const extra = (draft.tagText || '').trim();
      if (extra) {
        if (extra.startsWith('#')) {
          const norm = normalizeTag(extra);
          if (norm && !tags.includes(norm)) tags.push(norm);
        } else {
          note = extra;
        }
      }
      commitState(sortTransaction(state, id, { bucketId: draft.bucketId, note, tags }));
      delete ui.triageDrafts[id];
      render();
      showToast(`Sorted to ${BUCKET_MAP[draft.bucketId]?.shortName || draft.bucketId}`, () => {
        commitState(prev);
        render();
      });
      break;
    }

    case 'open-new-tx':
      openNewTxSheet();
      break;

    case 'edit-tx':
      openEditTxSheet(actionEl.dataset.id);
      break;

    case 'toggle-rf': {
      const bucketId = actionEl.dataset.bucket;
      if (bucketId === 'protein' && state.parentsCoverProtein) return;
      const wasChecked = Boolean(state.ringFence?.[state.activeMonth]?.[bucketId]);
      commitState(toggleRingFence(state, state.activeMonth, bucketId));
      render();
      if (bucketId === 'wishlist') showToast(!wasChecked ? 'Locked & credited to Wishlist Pool' : 'Unlocked from Wishlist Pool');
      else if (bucketId === 'buffer') showToast(!wasChecked ? 'Locked & credited to Buffer' : 'Unlocked from Buffer');
      else showToast(!wasChecked ? 'Protein confirmed' : 'Protein unchecked');
      break;
    }

    case 'toggle-invest-step': {
      const stepKey = actionEl.dataset.step;
      commitState(toggleInvestingStep(state, stepKey));
      render();
      break;
    }

    case 'chart-mode':
      ui.chartMode = actionEl.dataset.mode === 'weekly' ? 'weekly' : 'daily';
      render();
      break;

    case 'filter-bucket-go':
      ui.filterBucket = actionEl.dataset.bucket || 'all';
      ui.tab = 'log';
      render();
      window.scrollTo({ top: 0, behavior: 'auto' });
      break;

    case 'set-bucket-filter':
      ui.filterBucket = actionEl.dataset.bucket || 'all';
      render();
      break;

    case 'clear-tag-filter':
      ui.filterTag = null;
      render();
      break;

    case 'perform-rollover': {
      const res = performMonthEndRollover(state, state.activeMonth);
      commitState(res.state);
      ui.activeDayIdx = -1;
      ui.activeWeekIdx = -1;
      render();
      showToast(`Rolled ${formatINR(res.rolloverAmount)} into Wishlist · ${formatMonthLabel(res.state.activeMonth)}`);
      break;
    }

    case 'open-new-wishlist':
      openWishlistSheet();
      break;

    case 'wl-fund': {
      const id = actionEl.dataset.id;
      const item = state.wishlistItems.find((w) => w.id === id);
      if (!item || item.bought) return;
      const need = Math.max(0, item.target - item.allocated);
      if (need === 0) return;
      if (state.wishlistPool <= 0) {
        showToast('Wishlist Pool is ₹0 — lock Ring-Fence or rollover first');
        return;
      }
      const addAmt = Math.min(500, need, state.wishlistPool);
      commitState({
        ...state,
        wishlistPool: state.wishlistPool - addAmt,
        wishlistItems: state.wishlistItems.map((w) => w.id === id ? { ...w, allocated: w.allocated + addAmt, updatedAt: new Date().toISOString() } : w),
      });
      render();
      showToast(`Funded ${item.name} +${formatINR(addAmt)}`);
      break;
    }

    case 'wl-toggle-bought': {
      const id = actionEl.dataset.id;
      commitState({
        ...state,
        wishlistItems: state.wishlistItems.map((w) => w.id === id ? { ...w, bought: !w.bought, updatedAt: new Date().toISOString() } : w),
      });
      render();
      break;
    }

    case 'wl-delete': {
      const id = actionEl.dataset.id;
      const prev = cloneState(state);
      const item = state.wishlistItems.find((w) => w.id === id);
      commitState({ ...state, wishlistItems: state.wishlistItems.filter((w) => w.id !== id) });
      render();
      showToast(`Removed ${item ? item.name : 'item'}`, () => {
        commitState(prev);
        render();
      });
      break;
    }

    case 'toggle-parents-protein': {
      applyParentsCoverProteinToggle();
      render();
      showToast(state.parentsCoverProtein ? 'Protein shifted 60% Wishlist / 40% Buffer' : 'Protein returned to allowance');
      break;
    }

    case 'pa-toggle-form':
      ui.parentFormOpen = !ui.parentFormOpen;
      render();
      break;

    case 'pa-cycle':
      commitState(cycleParentAskStatus(state, actionEl.dataset.id));
      render();
      break;

    case 'pa-edit':
      openParentEditSheet(actionEl.dataset.id);
      break;

    case 'pa-delete': {
      const prev = cloneState(state);
      commitState(deleteParentAskItem(state, actionEl.dataset.id));
      if (ui.sheet?.type === 'parent-edit') closeSheet();
      render();
      showToast('Removed parent item', () => {
        commitState(prev);
        render();
      });
      break;
    }

    case 'pa-copy-whatsapp':
      copyToClipboard(formatParentsWhatsAppList(state.parentAskItems), 'WhatsApp list copied');
      break;

    case 'sub-toggle-form':
      ui.subFormOpen = !ui.subFormOpen;
      render();
      break;

    case 'sub-log': {
      const prev = cloneState(state);
      const sub = (state.subscriptions || []).find((s) => s.id === actionEl.dataset.id);
      if (!sub) return;
      const today = todayISO();
      const dateForMonth = today.slice(0, 7) === state.activeMonth ? today : `${state.activeMonth}-${String(Math.min(28, sub.billingDay)).padStart(2, '0')}`;
      commitState(logSubscriptionExpense(state, sub.id, dateForMonth));
      render();
      showToast(`Logged ${sub.name} · ${formatINR(sub.amount)}`, () => {
        commitState(prev);
        render();
      });
      break;
    }

    case 'sub-delete': {
      const prev = cloneState(state);
      commitState(deleteSubscription(state, actionEl.dataset.id));
      render();
      showToast('Subscription removed', () => {
        commitState(prev);
        render();
      });
      break;
    }

    case 'adjust-buffer': {
      const delta = Number(actionEl.dataset.delta) || 0;
      commitState({ ...state, bufferBalance: Math.max(0, (state.bufferBalance || 0) + delta), updatedAt: new Date().toISOString() });
      render();
      showToast(`Buffer ${delta >= 0 ? '+' : '−'}${formatINR(Math.abs(delta))}`);
      break;
    }

    case 'adjust-sip': {
      const delta = Number(actionEl.dataset.delta) || 0;
      commitState({ ...state, sipBalance: Math.max(0, (state.sipBalance || 0) + delta), updatedAt: new Date().toISOString() });
      render();
      showToast(`SIP ${delta >= 0 ? '+' : '−'}${formatINR(Math.abs(delta))}`);
      break;
    }

    case 'set-allowance': {
      const amt = Math.round(Number(actionEl.dataset.amount) || 20000);
      ui.customAllowanceOpen = false;
      ui.customAllowanceDraft = '';
      commitState({ ...state, allowance: amt, updatedAt: new Date().toISOString() });
      render();
      if (ui.sheet?.type === 'settings') renderSheet();
      showToast(`Allowance set to ${formatINR(amt)}`);
      break;
    }

    case 'open-custom-allowance': {
      ui.customAllowanceOpen = true;
      ui.customAllowanceDraft = String(state.allowance);
      render();
      if (ui.sheet?.type === 'settings') renderSheet();
      const input = document.getElementById('custom-allowance-input');
      if (input) input.focus();
      break;
    }

    case 'apply-custom-allowance': {
      const input = document.getElementById('custom-allowance-input');
      const val = Math.round(Number(input ? input.value : ui.customAllowanceDraft) || 0);
      if (val < 500) {
        showToast('Enter at least ₹500');
        return;
      }
      ui.customAllowanceOpen = val !== 15000 && val !== 20000;
      ui.customAllowanceDraft = String(val);
      commitState({ ...state, allowance: val, updatedAt: new Date().toISOString() });
      render();
      if (ui.sheet?.type === 'settings') renderSheet();
      showToast(`Allowance set to ${formatINR(val)}`);
      break;
    }

    case 'set-theme':
      commitState({ ...state, theme: actionEl.dataset.theme || 'auto', updatedAt: new Date().toISOString() });
      render();
      if (ui.sheet?.type === 'settings') renderSheet();
      break;

    case 'export-json':
      try {
        downloadBackup(state);
        showToast('JSON backup exported');
      } catch {
        showToast('Export failed');
      }
      break;

    case 'import-json':
      importInput.value = '';
      importInput.click();
      break;

    case 'load-sample': {
      const prev = cloneState(state);
      commitState(createSampleState());
      ui.activeDayIdx = -1;
      ui.activeWeekIdx = -1;
      render();
      showToast('Loaded IITD sample month', () => {
        commitState(prev);
        render();
      });
      break;
    }

    case 'clear-all': {
      const prev = cloneState(state);
      commitState(createEmptyState(state.allowance));
      ui.activeDayIdx = -1;
      ui.activeWeekIdx = -1;
      render();
      showToast('Cleared all data (₹0)', () => {
        commitState(prev);
        render();
        showToast('Data restored');
      });
      break;
    }

    // --- UPI & Cloud Sync Sheet Controls ---
    case 'upi-mode': {
      if (!ui.sheet || ui.sheet.type !== 'upi') return;
      ui.sheet.mode = actionEl.dataset.mode || 'parse';
      renderSheet();
      break;
    }

    case 'upi-sample': {
      if (!ui.sheet || ui.sheet.type !== 'upi') return;
      ui.sheet.rawText = SAMPLE_UPI_SMS;
      const parsed = deduplicateParsed(parseBankSMSText(SAMPLE_UPI_SMS, new Date(), state.savedPayees), state.transactions);
      ui.sheet.items = parsed.map((it) => ({ ...it, selected: !it.isDuplicate }));
      renderSheet();
      showToast(`Parsed ${parsed.length} debits (skipped OTP & credit)`);
      break;
    }

    case 'upi-parse': {
      if (!ui.sheet || ui.sheet.type !== 'upi') return;
      const ta = document.getElementById('upi-raw-input');
      if (ta) ui.sheet.rawText = ta.value;
      const parsed = deduplicateParsed(parseBankSMSText(ui.sheet.rawText, new Date(), state.savedPayees), state.transactions);
      ui.sheet.items = parsed.map((it) => ({ ...it, selected: !it.isDuplicate }));
      renderSheet();
      showToast(parsed.length ? `Found ${parsed.length} debits` : 'No debit SMS matched');
      break;
    }

    case 'upi-csv-open':
      upiCsvInput.value = '';
      upiCsvInput.click();
      break;

    case 'upi-import': {
      if (!ui.sheet || ui.sheet.type !== 'upi') return;
      const toImport = ui.sheet.items.filter((it) => it.selected);
      if (!toImport.length) return;
      const prev = cloneState(state);
      const count = importParsedUpiItems(toImport);
      if (shouldAutoClearPendingForSms(state.pendingPayment, toImport)) {
        commitState(cancelPendingPayment(state));
      }
      closeSheet();
      render();
      scheduleCloudPush();
      showToast(`Imported ${count} UPI ${count === 1 ? 'debit' : 'debits'}`, () => {
        commitState(prev);
        render();
        showToast('UPI import undone');
      });
      break;
    }

    case 'shortcut-auto-mode':
      ui.shortcutAutoLog = actionEl.dataset.auto === '1';
      renderSheet();
      break;

    case 'shortcut-test-sample': {
      const sampleSms = 'ICICI Bank Acct XX567 debited for Rs 140.00 on 24-Dec-26; SDA MOMOS CORNER credited. UPI:635855443322.';
      const dl = parseDeepLinkParams(`?sms=${encodeURIComponent(sampleSms)}&auto=${ui.shortcutAutoLog ? '1' : '0'}`, new Date(), state.savedPayees);
      if (dl && dl.kind === 'sms') {
        const deduped = deduplicateParsed(dl.items, state.transactions);
        const fresh = deduped.filter((i) => !i.isDuplicate);
        if (dl.auto && fresh.length) {
          const prev = cloneState(state);
          const count = importParsedUpiItems(fresh);
          if (shouldAutoClearPendingForSms(state.pendingPayment, fresh)) {
            commitState(cancelPendingPayment(state));
          }
          closeSheet();
          render();
          scheduleCloudPush();
          showToast(`Auto-logged ${count} test ICICI SMS debit`, () => {
            commitState(prev);
            render();
          });
        } else {
          openUpiSheet(dl.sms, 'parse');
          showToast('Preview opened from test SMS');
        }
      }
      break;
    }

    case 'cloud-connect': {
      if (!ui.sheet || ui.sheet.type !== 'upi') return;
      const token = (document.getElementById('sync-token-input')?.value || ui.sheet.tokenDraft || '').trim();
      const repo = (document.getElementById('sync-repo-input')?.value || ui.sheet.repoDraft || DEFAULT_SYNC_REPO).trim();
      if (!token) {
        ui.syncError = 'Enter a GitHub token with Contents Read/Write permission.';
        renderSheet();
        return;
      }
      if (!repo || !repo.includes('/')) {
        ui.syncError = `Enter a valid repo like ${DEFAULT_SYNC_REPO}.`;
        renderSheet();
        return;
      }
      saveSyncConfig({ provider: 'repo', repo, file: DEFAULT_SYNC_FILE, token, lastSyncAt: null });
      syncCfg = getSyncConfig();
      ui.sheet.tokenDraft = '';
      await runCloudSync(false);
      break;
    }

    case 'cloud-sync-now':
      await runCloudSync(false);
      break;

    case 'cloud-disconnect':
      clearSyncConfig();
      syncCfg = null;
      ui.syncStatus = 'local';
      ui.syncError = '';
      render();
      if (ui.sheet?.type === 'upi') renderSheet();
      showToast('Cloud sync disconnected (local data kept)');
      break;

    case 'copy-text':
      copyToClipboard(actionEl.dataset.text || '', 'Copied to clipboard');
      break;

    case 'open-widget-sheet':
      openWidgetSheet(actionEl.dataset.tab || 'lockscreen');
      break;

    case 'widget-tab':
      if (!ui.sheet || ui.sheet.type !== 'widgets') return;
      ui.sheet.tab = actionEl.dataset.tab || 'lockscreen';
      renderSheet();
      break;

    case 'widget-theme':
      if (!ui.sheet || ui.sheet.type !== 'widgets') return;
      ui.sheet.widgetTheme = actionEl.dataset.wtheme || 'auto';
      renderSheet();
      break;

    case 'widget-copy-script': {
      const baseUrl = `${window.location.origin}${window.location.pathname}`;
      const code = generateScriptableWidgetCode({
        baseUrl,
        theme: ui.sheet?.widgetTheme || 'auto',
        repo: syncCfg?.repo || DEFAULT_SYNC_REPO,
        file: syncCfg?.file || DEFAULT_SYNC_FILE,
      });
      copyToClipboard(code, 'Copied Scriptable widget JS');
      break;
    }

    case 'widget-download-script': {
      const baseUrl = `${window.location.origin}${window.location.pathname}`;
      const code = generateScriptableWidgetCode({
        baseUrl,
        theme: ui.sheet?.widgetTheme || 'auto',
        repo: syncCfg?.repo || DEFAULT_SYNC_REPO,
        file: syncCfg?.file || DEFAULT_SYNC_FILE,
      });
      try {
        const blob = new Blob([code], { type: 'text/javascript;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'MoneyOS_Widget.js';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast('Downloaded MoneyOS_Widget.js');
      } catch {
        showToast('Download failed — use Copy instead');
      }
      break;
    }

    case 'widget-test-preset': {
      const preset = WIDGET_PRESETS.find((p) => p.id === actionEl.dataset.preset);
      if (!preset) return;
      const prev = cloneState(state);
      commitState(addTransaction(state, {
        amount: preset.amount,
        bucketId: preset.bucketId,
        note: preset.note,
        tags: preset.tags.map((t) => (t.startsWith('#') ? t : `#${t}`)),
        date: todayISO(),
        source: 'deeplink',
      }));
      closeSheet();
      ui.tab = 'today';
      render();
      scheduleCloudPush();
      showToast(`Logged ${preset.note} · ${formatINR(preset.amount)}`, () => {
        commitState(prev);
        render();
      });
      break;
    }

    case 'widget-test-pad':
      closeSheet();
      ui.tab = 'today';
      ui.kpEditingAmt = false;
      render();
      requestAnimationFrame(() => {
        const inp = document.getElementById('zen-pad-inline-input');
        if (inp) {
          inp.focus();
          inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
      showToast('Keypad ready · Zero-SMS');
      break;

    // --- Quick-Add / Edit / Wishlist Half-Sheet ---
    case 'close-sheet':
      closeSheet();
      break;

    case 'sheet-preset': {
      if (!ui.sheet || ui.sheet.type !== 'tx') return;
      const preset = QUICK_PRESETS.find((p) => p.id === actionEl.dataset.preset);
      if (!preset) return;
      ui.sheet.selectedPresetId = preset.id;
      ui.sheet.amount = preset.amount;
      ui.sheet.bucketId = preset.bucketId;
      ui.sheet.note = preset.note;
      ui.sheet.tags = [...preset.tags];
      renderSheet();
      break;
    }

    case 'sheet-step': {
      if (!ui.sheet || ui.sheet.type !== 'tx') return;
      const delta = Number(actionEl.dataset.delta) || 0;
      const nextAmt = Math.max(0, Math.round(Number(ui.sheet.amount) || 0) + delta);
      ui.sheet.amount = nextAmt > 0 ? nextAmt : '';
      ui.sheet.selectedPresetId = null;
      const amtInput = document.getElementById('tx-amount');
      if (amtInput) {
        amtInput.value = ui.sheet.amount;
        syncAmountInputWidth(amtInput, ui.sheet.amount);
      }
      const cta = document.getElementById('sheet-cta-btn');
      if (cta) cta.textContent = ui.sheet.editId
        ? `Update ${nextAmt > 0 ? formatINR(nextAmt) : 'Expense'}`
        : `Log ${nextAmt > 0 ? formatINR(nextAmt) : 'Expense'}`;
      break;
    }

    case 'sheet-bucket': {
      if (!ui.sheet || ui.sheet.type !== 'tx') return;
      ui.sheet.bucketId = actionEl.dataset.bucket;
      ui.sheet.selectedPresetId = null;
      renderSheet();
      break;
    }

    case 'sheet-toggle-tag': {
      if (!ui.sheet || ui.sheet.type !== 'tx') return;
      const tag = normalizeTag(actionEl.dataset.tag);
      if (!tag) return;
      if (ui.sheet.tags.includes(tag)) ui.sheet.tags = ui.sheet.tags.filter((t) => t !== tag);
      else ui.sheet.tags.push(tag);
      renderSheet();
      break;
    }

    case 'sheet-add-tag':
      addCustomTagToSheet();
      break;

    case 'save-tx':
      saveTxFromSheet();
      break;

    case 'delete-tx': {
      if (!ui.sheet || ui.sheet.type !== 'tx' || !ui.sheet.editId) return;
      const prev = cloneState(state);
      commitState(deleteTransaction(state, ui.sheet.editId));
      closeSheet();
      render();
      showToast('Expense deleted', () => {
        commitState(prev);
        render();
        showToast('Expense restored');
      });
      break;
    }

    case 'save-wishlist':
      saveWishlistFromSheet();
      break;

    default:
      break;
  }
});

// Change events (checkboxes & selects inside UPI preview)
document.addEventListener('change', (e) => {
  const action = e.target.dataset?.action;
  if (!ui.sheet || ui.sheet.type !== 'upi') return;
  if (action === 'upi-toggle-item') {
    const idx = Number(e.target.dataset.idx);
    if (ui.sheet.items[idx]) {
      ui.sheet.items[idx].selected = Boolean(e.target.checked);
      renderSheet();
    }
  } else if (action === 'upi-item-bucket') {
    const idx = Number(e.target.dataset.idx);
    if (ui.sheet.items[idx] && BUCKET_MAP[e.target.value]) {
      ui.sheet.items[idx].bucketId = e.target.value;
    }
  }
});

// Inline forms (Ask Parents & Subscriptions)
document.addEventListener('submit', async (e) => {
  if (e.target.id === 'parent-add-form') {
    e.preventDefault();
    const name = document.getElementById('pa-name')?.value?.trim() || '';
    const category = document.getElementById('pa-cat')?.value || 'Essentials';
    const estCost = Number(document.getElementById('pa-cost')?.value) || 0;
    const note = document.getElementById('pa-note')?.value?.trim() || '';
    if (!name) return;
    commitState(addParentAskItem(state, { name, category, estCost, note, status: 'to-ask' }));
    ui.parentFormOpen = false;
    render();
    showToast(`Added ${name} to Ask Parents list`);
  } else if (e.target.id === 'parent-edit-form' && ui.sheet?.type === 'parent-edit') {
    e.preventDefault();
    const name = document.getElementById('pe-name')?.value?.trim() || '';
    const category = document.getElementById('pe-cat')?.value || 'Essentials';
    const estCost = Math.max(0, Math.round(Number(document.getElementById('pe-cost')?.value) || 0));
    const note = document.getElementById('pe-note')?.value?.trim() || '';
    if (!name) return;
    const editId = ui.sheet.id;
    commitState({
      ...state,
      parentAskItems: (state.parentAskItems || []).map((it) => (
        it.id === editId ? { ...it, name, category, estCost, note, updatedAt: new Date().toISOString() } : it
      )),
      updatedAt: new Date().toISOString(),
    });
    closeSheet();
    render();
    showToast(`Updated ${name}`);
  } else if (e.target.id === 'sub-add-form') {
    e.preventDefault();
    const name = document.getElementById('sub-name')?.value?.trim() || '';
    const amount = Number(document.getElementById('sub-amount')?.value) || 0;
    const billingDay = Number(document.getElementById('sub-day')?.value) || 1;
    if (!name || amount <= 0) return;
    commitState(addSubscription(state, { name, amount, billingDay }));
    ui.subFormOpen = false;
    render();
    showToast(`Added ${name} subscription`);
  } else if (e.target.id === 'payee-form' && ui.sheet?.type === 'pay') {
    e.preventDefault();
    stopScanCamera();
    const name = (document.getElementById('payee-name-input')?.value || ui.sheet.draftName || '').trim();
    const rawPa = (document.getElementById('payee-pa-input')?.value || ui.sheet.draftPa || '').trim();
    const rawQrInput = (document.getElementById('payee-qr-input')?.value || ui.sheet.draftQr || '').trim();
    const bucketId = document.getElementById('payee-bucket-input')?.value || ui.sheet.draftBucket || 'campus';
    const rawTags = document.getElementById('payee-tags-input')?.value || ui.sheet.draftTags || '';
    const rawAliases = document.getElementById('payee-aliases-input')?.value || ui.sheet.draftAliases || '';
    if (!name) return;
    const tags = rawTags.split(/[\s,]+/).map((t) => normalizeTag(t)).filter(Boolean);
    const smsAliases = rawAliases.split(',').map((a) => a.trim()).filter(Boolean);
    const upiUriRaw = /^upi:\/\/pay\?/i.test(rawQrInput) ? rawQrInput : '';
    const storeId = ui.sheet.editPayeeId || makeId('store');
    const updated = upsertStore(state, {
      id: storeId,
      name,
      category: bucketId,
      campusId: state.campusId || DEFAULT_CAMPUS_ID,
      upiUriRaw: upiUriRaw || undefined,
      payeeName: ui.sheet.draftPn || name,
      vpa: rawPa,
      tags,
      smsAliases,
      rawParams: ui.sheet.draftRawParams || {},
    });
    commitState(updated);
    const saved = (state.stores || []).find((st) => st.id === storeId) || (state.stores || [])[0];
    if (saved) {
      ui.sheet.selectedPayeeId = saved.id;
      ui.sheet.bucketId = saved.category;
      ui.sheet.tags = [...(saved.tags || [])];
      ui.sheet.note = saved.name;
    }
    const wasBatch = Boolean(ui.sheet.batchMode);
    ui.sheet.formOpen = false;
    ui.sheet.cameraActive = false;
    ui.sheet.editPayeeId = null;
    ui.sheet.scannedQR = null;
    ui.sheet.draftQr = '';
    ui.sheet.draftName = '';
    ui.sheet.draftPa = '';
    ui.sheet.draftPn = '';
    ui.sheet.draftAliases = '';
    ui.sheet.draftRawParams = {};
    renderSheet();
    render();
    scheduleCloudPush();
    showToast(upiUriRaw && hasSignedQrParam(upiUriRaw) ? `Saved ${name} (signed QR preserved)` : `Saved ${name}`);
    if (wasBatch) {
      await startLiveQrScan();
    }
  }
});

// Live input bindings without tearing down focus
document.addEventListener('input', (e) => {
  const id = e.target.id;

  // Direct tap-to-type inline keypad input (no re-render, keeps focus + iOS numeric keyboard)
  if (id === 'zen-pad-inline-input') {
    const cleaned = e.target.value.replace(/\D/g, '');
    const clamped = cleaned ? Math.min(99999, Number(cleaned)) : 0;
    const nextVal = cleaned ? String(clamped) : '';
    if (e.target.value !== nextVal) e.target.value = nextVal;
    ui.kpTrayTotal = clamped;
    ui.kpTrayParts = [];
    syncKeypadTrayLive();
    return;
  }

  // Keypad custom amount slider
  if (id === 'kp-amt-slider') {
    ui.kpTrayTotal = Math.max(0, Math.round(Number(e.target.value) || 0));
    ui.kpTrayParts = ui.kpTrayTotal > 0 ? [ui.kpTrayTotal] : [];
    syncKeypadTrayLive();
    return;
  }
  if (id === 'kp-custom-tag') {
    ui.kpCustomTag = e.target.value;
    return;
  }

  // Nightly Sort Queue draft note/tag input
  if (e.target.dataset?.triageTag) {
    const txId = e.target.dataset.triageTag;
    const tx = (state.transactions || []).find((t) => t.id === txId);
    if (tx) getTriageDraft(tx).tagText = e.target.value;
    return;
  }

  if (id === 'log-search') {
    ui.search = e.target.value;
    const metrics = computeMonthMetrics(state, state.activeMonth);
    const filtered = getFilteredTransactions(metrics.monthTxs);
    const container = document.getElementById('ledger-container');
    if (container) container.innerHTML = renderLedgerGroups(filtered);
    return;
  }
  if (id === 'custom-allowance-input') {
    ui.customAllowanceDraft = e.target.value;
    return;
  }
  if (!ui.sheet) return;
  if (ui.sheet.type === 'pay') {
    if (id === 'pay-amount-input') {
      const cleaned = e.target.value.replace(/\D/g, '');
      const clamped = cleaned ? Math.min(99999, Number(cleaned)) : 0;
      const nextVal = cleaned ? String(clamped) : '';
      if (e.target.value !== nextVal) e.target.value = nextVal;
      ui.sheet.amount = nextVal;
      syncAmountInputWidth(e.target, nextVal);
      const n = clamped;
      const suf = n > 0 ? ` ${formatINR(n)}` : '';
      const primaryBtn = document.getElementById('pay-primary-btn');
      if (primaryBtn) {
        const lbl = getPayAppLabel(getPreferredPayApp());
        primaryBtn.textContent = `Pay${suf} via ${lbl}`;
      }
    } else if (id === 'pay-note-input') {
      ui.sheet.note = e.target.value;
    } else if (id === 'payee-qr-input') {
      ui.sheet.draftQr = e.target.value;
      const parsed = parseUpiQRString(e.target.value);
      if (parsed) {
        ui.sheet.draftPa = parsed.pa;
        ui.sheet.draftPn = parsed.pn || '';
        ui.sheet.draftRawParams = parsed.rawParams || {};
        if (!ui.sheet.draftName && parsed.pn) {
          ui.sheet.draftName = parsed.pn;
          const nameEl = document.getElementById('payee-name-input');
          if (nameEl) nameEl.value = parsed.pn;
        }
        const paEl = document.getElementById('payee-pa-input');
        if (paEl) paEl.value = parsed.pa;
        ui.sheet.cameraMsg = parsed.isMerchantLikely ? 'Verified merchant QR parsed (mc/sign kept).' : `Parsed UPI ID: ${parsed.pa}`;
      }
    } else if (id === 'payee-name-input') {
      ui.sheet.draftName = e.target.value;
    } else if (id === 'payee-pa-input') {
      if (ui.sheet.draftPa !== e.target.value) ui.sheet.draftRawParams = {};
      ui.sheet.draftPa = e.target.value;
    } else if (id === 'payee-bucket-input') {
      ui.sheet.draftBucket = e.target.value;
    } else if (id === 'payee-tags-input') {
      ui.sheet.draftTags = e.target.value;
    } else if (id === 'payee-aliases-input') {
      ui.sheet.draftAliases = e.target.value;
    } else if (id === 'scan-new-name') {
      ui.sheet.draftName = e.target.value;
    } else if (id === 'scan-new-bucket') {
      ui.sheet.draftBucket = e.target.value;
    }
    return;
  }
  if (ui.sheet.type === 'shop-qr') {
    const q = ui.sheet;
    let qrSvg = '';
    try {
      qrSvg = renderQRSVG(q.payload, 224);
    } catch {
      qrSvg = '<div class="muted" style="font-size:12px;">QR payload too long to render.</div>';
    }
    sheetEl.innerHTML = `
      <div class="sheet-grab"></div>
      <div class="sheet-header">
        <button type="button" class="sheet-header-btn" data-action="close-sheet">Close</button>
        <h2 id="sheet-title" class="sheet-title">Saved Shop QR</h2>
        <span style="min-width:56px;"></span>
      </div>
      <div class="sheet-body">
        <div class="shop-qr-stage" id="shop-qr-stage">
          <div class="shop-qr-title">${esc(q.name)}</div>
          ${qrSvg}
          ${q.pa ? `<div class="shop-qr-vpa">${esc(q.pa)}</div>` : ''}
          <div style="font-size:11px;color:#6B6A66;">${q.isSigned ? 'Signed merchant QR (preserved verbatim)' : 'Standard UPI QR'} · Safe in Dark Mode</div>
        </div>
        <button type="button" class="btn btn-primary btn-block" style="min-height:48px;border-radius:999px;" data-action="shop-qr-download">${icon('download', 16)} Save QR Image for Gallery Scan</button>
        ${q.pa ? `<button type="button" class="btn btn-secondary btn-block btn-sm" style="min-height:44px;border-radius:999px;" data-action="pay-copy-pa" data-pa="${esc(q.pa)}">${icon('copy', 14)} Copy UPI ID (${esc(q.pa)})</button>` : ''}
        <div class="npci-note">In <strong>GPay / PhonePe / Paytm</strong>, tap <strong>Scan QR → Upload from gallery</strong> and select this saved image — works even on strict signed standees.</div>
      </div>
    `;
    return;
  }

  if (ui.sheet.type === 'sms-setup') {
    if (id === 'sms-setup-textarea') ui.sheet.testSmsText = e.target.value;
    return;
  }

  if (ui.sheet.type === 'upi') {
    if (id === 'upi-raw-input') ui.sheet.rawText = e.target.value;
    else if (id === 'sync-token-input') ui.sheet.tokenDraft = e.target.value;
    else if (id === 'sync-repo-input') ui.sheet.repoDraft = e.target.value;
    return;
  }
  if (ui.sheet.type === 'tx') {
    if (id === 'tx-amount') {
      ui.sheet.amount = e.target.value;
      ui.sheet.selectedPresetId = null;
      syncAmountInputWidth(e.target, e.target.value);
      const amtNum = Math.round(Number(e.target.value) || 0);
      const cta = document.getElementById('sheet-cta-btn');
      if (cta) cta.textContent = ui.sheet.editId
        ? `Update ${amtNum > 0 ? formatINR(amtNum) : 'Expense'}`
        : `Log ${amtNum > 0 ? formatINR(amtNum) : 'Expense'}`;
    } else if (id === 'tx-note') {
      ui.sheet.note = e.target.value;
    } else if (id === 'tx-custom-tag') {
      ui.sheet.customTag = e.target.value;
    } else if (id === 'tx-date') {
      ui.sheet.date = e.target.value;
    }
  } else if (ui.sheet.type === 'wishlist') {
    if (id === 'wl-name') ui.sheet.name = e.target.value;
    else if (id === 'wl-target') ui.sheet.target = e.target.value;
    else if (id === 'wl-allocated') ui.sheet.allocated = e.target.value;
  }
});

// Commit inline keypad edit on blur (short guard so clicking Log/Pay/+₹50/Clear completes cleanly first)
document.addEventListener('blur', (e) => {
  if (e.target.id !== 'zen-pad-inline-input') return;
  setTimeout(() => {
    if (!ui.kpEditingAmt) return;
    if (document.activeElement?.id === 'zen-pad-inline-input') return;
    commitInlinePadAmt();
  }, 120);
}, true);

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.sheet) {
    closeSheet();
    return;
  }
  if (e.key === 'Enter' && e.target.id === 'zen-pad-inline-input') {
    e.preventDefault();
    commitInlinePadAmt();
    return;
  }
  if (e.key === 'Enter' && e.target.id === 'tx-custom-tag') {
    e.preventDefault();
    addCustomTagToSheet();
    return;
  }
  if (e.key === 'Enter' && e.target.closest && e.target.closest('[data-chart-day]')) {
    ui.activeDayIdx = Number(e.target.closest('[data-chart-day]').dataset.chartDay);
    render();
  }
});

// JSON Backup Import
importInput.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const imported = parseImportedJSON(text);
    commitState(imported);
    ui.activeDayIdx = -1;
    ui.activeWeekIdx = -1;
    ui.filterBucket = 'all';
    ui.filterTag = null;
    ui.search = '';
    render();
    showToast(`Imported ${imported.transactions.length} entries`);
  } catch (err) {
    showToast(`Import error: ${err?.message || 'Invalid JSON'}`);
  }
});

// SBI / ICICI CSV Statement Import
upiCsvInput.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = deduplicateParsed(parseStatementCSV(text, new Date(), state.savedPayees), state.transactions);
    if (!ui.sheet || ui.sheet.type !== 'upi') openUpiSheet('', 'parse');
    ui.sheet.items = parsed.map((it) => ({ ...it, selected: !it.isDuplicate }));
    renderSheet();
    showToast(parsed.length ? `Parsed ${parsed.length} CSV debits` : 'No debit rows found in CSV');
  } catch {
    showToast('CSV read failed');
  }
});

// Photo / Gallery QR Decode Fallback (delegated change listener for dynamically rendered #qr-photo-input)
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'qr-photo-input') return;
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    const raw = await decodeQRFromImageFile(file);
    if (!raw) {
      if (ui.sheet?.type === 'pay') {
        ui.sheet.cameraMsg = 'No QR code found in that photo — try a clearer crop or Paste QR.';
        renderSheet();
      }
      showToast('No QR code detected in photo');
      return;
    }
    handleDecodedUpiQR(raw, false);
  } catch {
    showToast('Could not read QR image');
  }
});

// ============================================================================
// Boot: Pairing URL (?pair=...), Deep-Links (?sms=... / ?add=...), Auto-Sync
// ============================================================================

applyTheme(state.theme);
render();

(async function handleBootLinksAndSync() {
  try {
    // 1) Device Pairing Link (?pair=...) — Private GitHub Repo
    const pair = parseDevicePairParams(window.location.search);
    if (pair) {
      if (window.history && window.history.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      saveSyncConfig({
        provider: 'repo',
        repo: pair.repo || DEFAULT_SYNC_REPO,
        file: pair.file || DEFAULT_SYNC_FILE,
        token: pair.token,
        lastSyncAt: null,
      });
      syncCfg = getSyncConfig();
      await runCloudSync(false);
      return;
    }

    // 2) SMS / Quick-Add Deep-Links (?sms=... or ?add=...)
    const dl = parseDeepLinkParams(window.location.search, new Date(), state.savedPayees);
    if (dl) {
      if (window.history && window.history.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      if (dl.kind === 'sms') {
        if (dl.auto && dl.items.length === 1) {
          const singleSms = parseExpenseSMS(dl.sms, new Date());
          const prev = cloneState(state);
          const res = ingestExpenseSmsWithPendingMatch(state, singleSms, {
            nowMs: Date.now(),
            ttlMs: PENDING_PAYMENT_TTL_MS,
          });
          if (res.ok) {
            commitState(res.state);
            render();
            scheduleCloudPush();
            showToast(res.toast, () => {
              commitState(prev);
              render();
            });
          } else {
            render();
            showToast(res.toast);
          }
        } else {
          const deduped = deduplicateParsed(dl.items, state.transactions);
          const fresh = deduped.filter((i) => !i.isDuplicate);
          if (dl.auto && fresh.length) {
            const prev = cloneState(state);
            const count = importParsedUpiItems(fresh);
            if (shouldAutoClearPendingForSms(state.pendingPayment, fresh)) {
              commitState(cancelPendingPayment(state));
            }
            render();
            scheduleCloudPush();
            showToast(`Auto-logged ${count} UPI ${count === 1 ? 'debit' : 'debits'}`, () => {
              commitState(prev);
              render();
            });
          } else {
            openUpiSheet(dl.sms, 'parse');
          }
        }
      } else if (dl.kind === 'add') {
        ui.tab = 'today';
        if (dl.auto) {
          const prev = cloneState(state);
          commitState(addTransaction(state, {
            amount: dl.amount,
            bucketId: dl.bucketId,
            note: dl.note,
            tags: dl.tags,
            unsorted: Boolean(dl.unsorted),
            date: dl.date,
            source: 'deeplink',
          }));
          render();
          scheduleCloudPush();
          showToast(`Logged ${dl.note} · ${formatINR(dl.amount)}${dl.unsorted ? ' (Unsorted)' : ''}`, () => {
            commitState(prev);
            render();
          });
        } else {
          openNewTxSheet({
            amount: dl.amount,
            bucketId: dl.bucketId,
            note: dl.note,
            tags: dl.tags,
            unsorted: Boolean(dl.unsorted),
            date: dl.date,
            source: 'deeplink',
          });
        }
      } else if (dl.kind === 'focus-pad') {
        ui.tab = 'today';
        if (dl.section) ui.kpSection = dl.section;
        ui.kpUnsorted = Boolean(dl.unsorted);
        ui.kpTrayTotal = dl.amount > 0 ? dl.amount : 0;
        ui.kpTrayParts = dl.amount > 0 ? [dl.amount] : [];
        ui.kpCustomTag = '';
        ui.kpEditingAmt = false;
        render();
        requestAnimationFrame(() => {
          const inp = document.getElementById('zen-pad-inline-input');
          if (inp) inp.focus({ preventScroll: false });
        });
        showToast('Keypad ready · Zero-SMS');
      } else if (dl.kind === 'scan-pay') {
        ui.tab = 'today';
        render();
        openPaySheet(dl.app || null, 'scan', true);
      }
    }

    // 3) Silent background sync on boot if configured & online
    if (isSyncConfigured(syncCfg) && navigator.onLine !== false) {
      await runCloudSync(true);
    }
  } catch {
    // Ignore malformed query params silently
  }
})();
