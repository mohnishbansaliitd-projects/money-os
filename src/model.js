// Money OS — IITD Edition (v12)
// Pure, zero-dependency domain model & financial engine (ES module)

import { DEFAULT_CAMPUS_ID, buildPresetStores, getCampusPreset } from './campus_presets.js';

export const PENDING_PAYMENT_TTL_MS = 20 * 60 * 1000;

export const RING_FENCE_IDS = ['protein', 'wishlist', 'buffer'];
export const CAMPUS_IDS = ['campus', 'sda', 'commute', 'essentials', 'subscriptions', 'books'];
export const DISCRETIONARY_IDS = ['parties', ...CAMPUS_IDS];

export const BUCKETS = [
  {
    id: 'protein',
    name: 'Protein & Gym Fuel',
    shortName: 'Protein',
    group: 'ringfence',
    icon: 'dumbbell',
    tier15: 3800,
    tier20: 4200,
    ratio: 0.21,
  },
  {
    id: 'wishlist',
    name: 'Wishlist Fund',
    shortName: 'Wishlist',
    group: 'ringfence',
    icon: 'gift',
    tier15: 1800,
    tier20: 3000,
    ratio: 0.15,
  },
  {
    id: 'buffer',
    name: 'Buffer / Starter SIP',
    shortName: 'Buffer & SIP',
    group: 'ringfence',
    icon: 'shield',
    tier15: 1000,
    tier20: 2000,
    ratio: 0.10,
  },
  {
    id: 'campus',
    name: 'Nescafe & Night Mess',
    shortName: 'Nescafe & Mess',
    group: 'campus',
    icon: 'coffee',
    tier15: 1800,
    tier20: 2000,
    ratio: 0.10,
  },
  {
    id: 'sda',
    name: 'SDA Market & Delivery',
    shortName: 'SDA & Food',
    group: 'campus',
    icon: 'utensils',
    tier15: 1200,
    tier20: 1600,
    ratio: 0.08,
  },
  {
    id: 'parties',
    name: 'Delhi Parties, Liquor & Uber',
    shortName: 'Parties & Out',
    group: 'party',
    icon: 'moon',
    tier15: 3400,
    tier20: 5000,
    ratio: 0.25,
  },
  {
    id: 'commute',
    name: 'Auto, Yulu & Metro',
    shortName: 'Auto & Yulu',
    group: 'campus',
    icon: 'train',
    tier15: 600,
    tier20: 700,
    ratio: 0.035,
  },
  {
    id: 'essentials',
    name: 'Essentials & Body Wash',
    shortName: 'Essentials',
    group: 'campus',
    icon: 'droplet',
    tier15: 600,
    tier20: 600,
    ratio: 0.03,
  },
  {
    id: 'subscriptions',
    name: 'Subscriptions',
    shortName: 'Subs',
    group: 'campus',
    icon: 'repeat',
    tier15: 400,
    tier20: 500,
    ratio: 0.025,
  },
  {
    id: 'books',
    name: 'Books & Personal Growth',
    shortName: 'Books',
    group: 'campus',
    icon: 'book',
    tier15: 400,
    tier20: 400,
    ratio: 0.02,
  },
];

export const BUCKET_MAP = Object.fromEntries(BUCKETS.map((b) => [b.id, b]));

export const KEYPAD_SECTIONS = [
  {
    id: 'nightmess',
    label: 'Night Mess',
    bucketId: 'campus',
    tags: ['#night-mess', '#campus'],
    mode: 'brackets',
    note: 'Night Mess',
    items: [],
  },
  {
    id: 'nescafe',
    label: 'Nescafe',
    bucketId: 'campus',
    tags: ['#nescafe', '#campus'],
    items: [
      { id: 'kp-nc-coffee', label: 'Coffee', amount: 20, bucketId: 'campus', tags: ['#nescafe', '#campus'], note: 'Nescafe Coffee', icon: 'coffee' },
      { id: 'kp-nc-sandwich', label: 'Sandwich', amount: 30, bucketId: 'campus', tags: ['#nescafe', '#sandwich', '#campus'], note: 'Nescafe Sandwich', icon: 'utensils' },
      { id: 'kp-nc-patties-30', label: 'Patties', amount: 30, bucketId: 'campus', tags: ['#nescafe', '#patties', '#campus'], note: 'Nescafe Patties', icon: 'utensils' },
      { id: 'kp-nc-patties-40', label: 'Patties', amount: 40, bucketId: 'campus', tags: ['#nescafe', '#patties', '#campus'], note: 'Nescafe Patties', icon: 'utensils' },
      { id: 'kp-nc-corn', label: 'Sweet Corn', amount: 40, bucketId: 'campus', tags: ['#nescafe', '#sweet-corn', '#campus'], note: 'Sweet Corn', icon: 'utensils' },
      { id: 'kp-nc-cold', label: 'Cold Coffee', amount: 50, bucketId: 'campus', tags: ['#nescafe', '#cafe', '#campus'], note: 'Cold Coffee', icon: 'cup' },
    ],
  },
  {
    id: 'sda',
    label: 'SDA',
    bucketId: 'sda',
    tags: ['#sda', '#food'],
    items: [
      { id: 'kp-sda-momos', label: 'Momos', amount: 70, bucketId: 'sda', tags: ['#sda', '#momos', '#food'], note: 'SDA Momos', icon: 'utensils' },
      { id: 'kp-sda-coffee', label: 'Coffee', amount: 80, bucketId: 'sda', tags: ['#sda', '#cafe'], note: 'SDA Coffee', icon: 'cup' },
      { id: 'kp-sda-rajma', label: 'Rajma Chawal', amount: 90, bucketId: 'sda', tags: ['#sda', '#food'], note: 'Rajma Chawal', icon: 'utensils' },
      { id: 'kp-sda-snacks', label: 'Snacks', amount: 100, bucketId: 'sda', tags: ['#sda', '#food'], note: 'SDA Snacks', icon: 'utensils' },
      { id: 'kp-sda-lunch', label: 'Basic Lunch', amount: 150, bucketId: 'sda', tags: ['#sda', '#food'], note: 'SDA Lunch', icon: 'utensils' },
      { id: 'kp-sda-delivery', label: 'Swiggy/Zomato', amount: 250, bucketId: 'sda', tags: ['#swiggy', '#zomato', '#food'], note: 'Swiggy / Zomato', icon: 'utensils' },
    ],
  },
  {
    id: 'commute',
    label: 'Auto / Yulu',
    bucketId: 'commute',
    tags: ['#commute'],
    items: [
      { id: 'kp-cm-auto-10', label: 'Auto', amount: 10, bucketId: 'commute', tags: ['#auto', '#commute'], note: 'Auto', icon: 'car' },
      { id: 'kp-cm-auto-15', label: 'Auto', amount: 15, bucketId: 'commute', tags: ['#auto', '#commute'], note: 'Auto', icon: 'car' },
      { id: 'kp-cm-auto-20', label: 'Auto', amount: 20, bucketId: 'commute', tags: ['#auto', '#commute'], note: 'Auto', icon: 'car' },
      { id: 'kp-cm-metro', label: 'Metro', amount: 40, bucketId: 'commute', tags: ['#metro', '#commute'], note: 'Delhi Metro', icon: 'train' },
      { id: 'kp-cm-yulu-topup', label: 'Yulu Top-Up', amount: 500, bucketId: 'commute', tags: ['#yulu', '#commute'], note: 'Yulu Wallet Top-Up', icon: 'train', yuluTopUp: 500 },
      { id: 'kp-cm-yulu-ride', label: 'Yulu Ride', amount: 20, bucketId: 'commute', tags: ['#yulu', '#commute'], note: 'Yulu Ride', icon: 'train', yuluRide: 20 },
    ],
  },
  {
    id: 'parties',
    label: 'Delivery / Party',
    bucketId: 'parties',
    tags: ['#party'],
    items: [
      { id: 'kp-pt-swiggy', label: 'Swiggy', amount: 250, bucketId: 'sda', tags: ['#swiggy', '#food'], note: 'Swiggy Order', icon: 'utensils' },
      { id: 'kp-pt-zomato', label: 'Zomato', amount: 300, bucketId: 'sda', tags: ['#zomato', '#food'], note: 'Zomato Order', icon: 'utensils' },
      { id: 'kp-pt-uber', label: 'Split Uber', amount: 250, bucketId: 'parties', tags: ['#uber', '#split', '#delhi'], note: 'Split Uber', icon: 'car' },
      { id: 'kp-pt-outing', label: 'Outing', amount: 500, bucketId: 'parties', tags: ['#delhi', '#party'], note: 'Delhi Outing', icon: 'moon' },
      { id: 'kp-pt-night', label: 'Party Night', amount: 1500, bucketId: 'parties', tags: ['#party', '#delhi'], note: 'Party Night', icon: 'moon' },
    ],
  },
  {
    id: 'essentials',
    label: 'Essentials',
    bucketId: 'essentials',
    tags: ['#essentials'],
    items: [
      { id: 'kp-es-wash', label: 'Body Wash', amount: 250, bucketId: 'essentials', tags: ['#body-wash', '#grooming'], note: 'Body Wash', icon: 'droplet' },
      { id: 'kp-es-toiletries', label: 'Toiletries', amount: 150, bucketId: 'essentials', tags: ['#grooming'], note: 'Toiletries', icon: 'droplet' },
      { id: 'kp-es-haircut', label: 'Haircut', amount: 180, bucketId: 'essentials', tags: ['#grooming'], note: 'Haircut', icon: 'droplet' },
      { id: 'kp-es-laundry', label: 'Laundry', amount: 100, bucketId: 'essentials', tags: ['#campus'], note: 'Laundry', icon: 'droplet' },
      { id: 'kp-es-groceries', label: 'Groceries', amount: 120, bucketId: 'essentials', tags: ['#food'], note: 'Groceries', icon: 'utensils' },
    ],
  },
  {
    id: 'subs',
    label: 'Subs',
    bucketId: 'subscriptions',
    tags: ['#subscription'],
    items: [
      { id: 'kp-sub-spotify', label: 'Spotify', amount: 59, bucketId: 'subscriptions', tags: ['#subscription'], note: 'Spotify Student', icon: 'repeat' },
      { id: 'kp-sub-icloud', label: 'iCloud', amount: 75, bucketId: 'subscriptions', tags: ['#subscription'], note: 'iCloud+ 50GB', icon: 'repeat' },
      { id: 'kp-sub-yt', label: 'YouTube', amount: 149, bucketId: 'subscriptions', tags: ['#subscription'], note: 'YouTube Premium', icon: 'repeat' },
      { id: 'kp-sub-ai', label: 'AI / App', amount: 200, bucketId: 'subscriptions', tags: ['#subscription'], note: 'AI / App Sub', icon: 'repeat' },
      { id: 'kp-sub-other', label: 'Other Sub', amount: 100, bucketId: 'subscriptions', tags: ['#subscription'], note: 'Subscription', icon: 'repeat' },
    ],
  },
];

export const QUICK_PRESETS = [
  { id: 'nescafe', label: 'Nescafe', amount: 20, bucketId: 'campus', tags: ['#nescafe', '#campus'], icon: 'coffee', note: 'Nescafe' },
  { id: 'patties', label: 'Patties', amount: 30, bucketId: 'campus', tags: ['#nescafe', '#patties', '#campus'], icon: 'utensils', note: 'Nescafe Patties' },
  { id: 'sandwich', label: 'Sandwich', amount: 30, bucketId: 'campus', tags: ['#nescafe', '#sandwich', '#campus'], icon: 'utensils', note: 'Nescafe Sandwich' },
  { id: 'momos', label: 'Momos', amount: 70, bucketId: 'sda', tags: ['#sda', '#momos', '#food'], icon: 'utensils', note: 'SDA Momos' },
  { id: 'rajma-chawal', label: 'Rajma Chawal', amount: 90, bucketId: 'sda', tags: ['#sda', '#food'], icon: 'utensils', note: 'Rajma Chawal' },
  { id: 'auto-15', label: 'Auto', amount: 15, bucketId: 'commute', tags: ['#auto', '#commute'], icon: 'car', note: 'Auto' },
  { id: 'split-uber', label: 'Split Uber', amount: 250, bucketId: 'parties', tags: ['#uber', '#split', '#delhi'], icon: 'car', note: 'Split Uber' },
  { id: 'party-night', label: 'Party Night', amount: 1500, bucketId: 'parties', tags: ['#party', '#delhi'], icon: 'moon', note: 'Party Night' },
  { id: 'body-wash', label: 'Body Wash', amount: 250, bucketId: 'essentials', tags: ['#body-wash', '#grooming'], icon: 'droplet', note: 'Body Wash' },
];

export const SMART_TAGS = [
  '#night-mess',
  '#nescafe',
  '#patties',
  '#sandwich',
  '#sweet-corn',
  '#cafe',
  '#sda',
  '#momos',
  '#swiggy',
  '#zomato',
  '#auto',
  '#yulu',
  '#metro',
  '#uber',
  '#split',
  '#party',
  '#liquor',
  '#protein',
  '#whey',
  '#gym',
  '#body-wash',
  '#grooming',
  '#subscription',
  '#books',
  '#impulse',
  '#guilt-free',
  '#campus',
  '#commute',
  '#food',
  '#delhi',
  '#psych',
  '#upi',
  '#unsorted',
];

const PARENT_CATEGORIES = ['Nutrition', 'Essentials', 'Academics', 'Gear'];
const PARENT_STATUS_ORDER = ['to-ask', 'requested', 'got'];
const TX_SOURCES = ['manual', 'upi-sms', 'upi-csv', 'deeplink', 'upi-pay'];
const INVESTING_STEP_KEYS = ['cushion', 'learnBasics', 'directSip'];
const DELETED_IDS_CAP = 300;
const DAILY_OTHER_IDS = ['commute', 'essentials', 'subscriptions', 'books'];

const MONTH_NAMES_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_LABELS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function nowISO() {
  return new Date().toISOString();
}

function tsOf(iso) {
  if (!iso || typeof iso !== 'string') return 0;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : 0;
}

function toLocalDate(refDate = new Date()) {
  if (typeof refDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(refDate)) {
    const [y, m, d] = refDate.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const d = refDate instanceof Date ? refDate : new Date(refDate);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function toLocalISO(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function daysInMonthOf(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

function emptyMonthRingFence() {
  return {
    protein: false,
    wishlist: false,
    buffer: false,
    credited: { wishlist: 0, buffer: 0 },
  };
}

function emptyInvestingChecklist() {
  return {
    cushion: false,
    learnBasics: false,
    directSip: false,
  };
}

function makeId(prefix = 'tx') {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function capDeletedIds(list) {
  const map = new Map();
  for (const entry of Array.isArray(list) ? list : []) {
    if (!entry || typeof entry.id !== 'string' || !entry.id.trim()) continue;
    const id = entry.id.trim();
    const deletedAt = typeof entry.deletedAt === 'string' ? entry.deletedAt : nowISO();
    const prev = map.get(id);
    if (!prev || tsOf(deletedAt) > tsOf(prev.deletedAt)) {
      map.set(id, { id, deletedAt });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => tsOf(b.deletedAt) - tsOf(a.deletedAt))
    .slice(0, DELETED_IDS_CAP);
}

export function getBucketCaps(allowance, options = {}) {
  const amt = Math.round(Number(allowance) || 0);
  if (amt <= 0) {
    return Object.fromEntries(BUCKETS.map((b) => [b.id, 0]));
  }

  const step = amt < 1000 ? 1 : 10;
  let caps;
  if (amt === 15000) {
    caps = Object.fromEntries(BUCKETS.map((b) => [b.id, b.tier15]));
  } else if (amt === 20000) {
    caps = Object.fromEntries(BUCKETS.map((b) => [b.id, b.tier20]));
  } else {
    caps = {};
    let sum = 0;
    for (const b of BUCKETS) {
      const v = Math.round((amt * b.ratio) / step) * step;
      caps[b.id] = v;
      sum += v;
    }
    const delta = amt - sum;
    if (delta !== 0) {
      if (caps.parties + delta >= 0) {
        caps.parties += delta;
      } else {
        caps.wishlist += delta;
      }
    }
  }

  if (options && options.parentsCoverProtein) {
    const freed = caps.protein || 0;
    caps.protein = 0;
    const toBuffer = Math.round((freed * 0.4) / step) * step;
    const toWishlist = freed - toBuffer;
    caps.wishlist = (caps.wishlist || 0) + toWishlist;
    caps.buffer = (caps.buffer || 0) + toBuffer;
  }

  return caps;
}

export function getRingFenceTotal(caps) {
  return (caps.protein || 0) + (caps.wishlist || 0) + (caps.buffer || 0);
}

export function getWeeklyCampusTarget(allowance, caps) {
  const amt = Math.round(Number(allowance) || 0);
  const resolved = caps || getBucketCaps(amt);
  if (amt === 15000) return 1100;
  if (amt === 20000) return 1200;
  const campusTotal = CAMPUS_IDS.reduce((s, id) => s + (resolved[id] || 0), 0);
  return Math.round(campusTotal / 4.33 / 10) * 10;
}

export function formatINR(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return '₹0';
  const rounded = Math.round(num);
  if (rounded === 0) return '₹0';
  const formatted = Math.abs(rounded).toLocaleString('en-IN');
  return rounded < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function todayISO(refDate = new Date()) {
  return toLocalISO(toLocalDate(refDate));
}

export function monthKeyFromDate(dateStr) {
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}/.test(dateStr)) {
    return dateStr.slice(0, 7);
  }
  return todayISO().slice(0, 7);
}

export function nextMonthKey(monthKey) {
  const [y, m] = String(monthKey).split('-').map(Number);
  if (!y || !m) return todayISO().slice(0, 7);
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  return `${nextY}-${pad2(nextM)}`;
}

export function prevMonthKey(monthKey) {
  const [y, m] = String(monthKey).split('-').map(Number);
  if (!y || !m) return todayISO().slice(0, 7);
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  return `${prevY}-${pad2(prevM)}`;
}

export function formatMonthLabel(monthKey) {
  const [y, m] = String(monthKey).split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return String(monthKey || '');
  return `${MONTH_NAMES_SHORT[m - 1]} ${y}`;
}

export function getWeekBounds(refDate = new Date()) {
  const d = toLocalDate(refDate);
  const dow = d.getDay();
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToMon);
  const days = [];
  for (let i = 0; i < 7; i += 1) {
    const cur = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    days.push(toLocalISO(cur));
  }
  return {
    start: days[0],
    end: days[6],
    days,
  };
}

export function normalizeTag(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/^#+/, '')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (!cleaned) return '';
  return `#${cleaned}`;
}

function normalizeTagsList(tags) {
  if (!Array.isArray(tags)) return [];
  const seen = new Set();
  const out = [];
  for (const t of tags) {
    const norm = normalizeTag(t);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
    }
  }
  return out;
}

function sortTransactions(txs) {
  return [...txs].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    const at = a.time || '';
    const bt = b.time || '';
    if (at !== bt) return at < bt ? 1 : -1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

export function createEmptyState(allowance = 20000, refDate = new Date()) {
  const activeMonth = monthKeyFromDate(todayISO(refDate));
  return {
    version: 12,
    allowance: Math.round(Number(allowance) || 20000),
    theme: 'auto',
    privacyMode: false,
    preferredPayApp: 'gpay',
    autoLaunchPayOnScan: true,
    campusId: DEFAULT_CAMPUS_ID,
    activeMonth,
    isSampleData: false,
    parentsCoverProtein: false,
    updatedAt: nowISO(),
    deletedIds: [],
    investingChecklist: emptyInvestingChecklist(),
    transactions: [],
    ringFence: {},
    wishlistPool: 0,
    wishlistItems: [],
    bufferBalance: 0,
    bufferTarget: 10000,
    sipBalance: 0,
    sipMonthlyTarget: 1000,
    yuluWallet: {
      balance: 0,
      lastTopUp: null,
      ridesLogged: 0,
    },
    subscriptions: [],
    parentAskItems: [],
    savedPayees: [],
    stores: [],
    pendingPayment: null,
    rolloverHistory: [],
  };
}

export function createSampleState(refDate = new Date()) {
  const ref = toLocalDate(refDate);
  const year = ref.getFullYear();
  const monthIdx = ref.getMonth();
  const activeMonth = `${year}-${pad2(monthIdx + 1)}`;
  const todayDay = ref.getDate();

  const dayDate = (preferredDay) => {
    const clamped = Math.max(1, Math.min(todayDay, preferredDay));
    return `${activeMonth}-${pad2(clamped)}`;
  };
  const daysAgo = (offset) => {
    const clamped = Math.max(1, todayDay - offset);
    return `${activeMonth}-${pad2(clamped)}`;
  };
  const atPct = (frac) => Math.max(1, Math.min(todayDay, Math.max(1, Math.round(todayDay * frac))));

  const baseTs = ref.getTime();
  const stamp = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 12, 0, 0).toISOString();
  const yuluTopUpDate = dayDate(atPct(0.20));

  const rawTxs = [
    { id: 'smp-01', date: dayDate(1), amount: 59, bucketId: 'subscriptions', note: 'Spotify Student', tags: ['#subscription'], createdAt: baseTs - 21000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-02', date: dayDate(atPct(0.14)), amount: 40, bucketId: 'commute', note: 'Hauz Khas Metro', tags: ['#metro', '#commute'], createdAt: baseTs - 20000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-03', date: dayDate(atPct(0.18)), amount: 20, bucketId: 'campus', note: 'Nescafe Coffee', tags: ['#nescafe', '#campus'], createdAt: baseTs - 19000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-04', date: yuluTopUpDate, amount: 500, bucketId: 'commute', note: 'Yulu Wallet Top-Up', tags: ['#yulu', '#commute'], createdAt: baseTs - 18000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-05', date: dayDate(atPct(0.25)), amount: 250, bucketId: 'essentials', note: 'Body Wash', tags: ['#body-wash', '#grooming'], createdAt: baseTs - 17000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-06', date: dayDate(atPct(0.30)), amount: 75, bucketId: 'subscriptions', note: 'iCloud+ 50GB', tags: ['#subscription'], createdAt: baseTs - 16000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-07', date: dayDate(atPct(0.34)), amount: 70, bucketId: 'sda', note: 'SDA Momos', tags: ['#sda', '#momos', '#food'], createdAt: baseTs - 15000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-08', date: dayDate(atPct(0.38)), amount: 30, bucketId: 'campus', note: 'Nescafe Patties', tags: ['#nescafe', '#patties', '#campus'], createdAt: baseTs - 14000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-09', date: dayDate(atPct(0.42)), amount: 180, bucketId: 'essentials', note: 'Hostel Haircut', tags: ['#grooming'], createdAt: baseTs - 13000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-10', date: dayDate(atPct(0.48)), amount: 90, bucketId: 'sda', note: 'Rajma Chawal (SDA)', tags: ['#sda', '#food'], createdAt: baseTs - 12000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-11', date: dayDate(atPct(0.52)), amount: 320, bucketId: 'books', note: 'Psychology Book', tags: ['#books', '#psych'], createdAt: baseTs - 11000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-12', date: dayDate(atPct(0.58)), amount: 1500, bucketId: 'parties', note: 'Delhi Party Night (SDA)', tags: ['#party', '#delhi'], createdAt: baseTs - 10000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false, refunds: [{ id: 'ref-kabir-01', amount: 500, from: 'Kabir', date: dayDate(Math.min(todayDay, atPct(0.58) + 1)) }] },
    { id: 'smp-13', date: dayDate(atPct(0.59)), amount: 250, bucketId: 'parties', note: 'Split Uber to Hostel', tags: ['#uber', '#split', '#delhi'], createdAt: baseTs - 9000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-14', date: daysAgo(4), amount: 30, bucketId: 'campus', note: 'Nescafe Sandwich', tags: ['#nescafe', '#sandwich', '#campus'], createdAt: baseTs - 8000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-15', date: daysAgo(3), amount: 250, bucketId: 'sda', note: 'Swiggy Late Dinner', tags: ['#swiggy', '#food'], createdAt: baseTs - 7000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-16', date: daysAgo(2), amount: 15, bucketId: 'commute', note: 'Auto from Gate', tags: ['#auto', '#commute'], createdAt: baseTs - 6000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-17', date: daysAgo(2), amount: 120, bucketId: 'campus', note: 'Night Mess', tags: ['#night-mess', '#campus'], createdAt: baseTs - 5000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-18', date: daysAgo(1), amount: 135, bucketId: 'campus', note: 'Random ₹135', tags: ['#unsorted'], createdAt: baseTs - 4000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: true },
    { id: 'smp-19', date: daysAgo(1), amount: 70, bucketId: 'campus', note: 'Night Mess', tags: ['#night-mess', '#campus'], createdAt: baseTs - 3000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
    { id: 'smp-20', date: daysAgo(0), amount: 85, bucketId: 'campus', note: 'Quick spend ₹85', tags: ['#unsorted'], createdAt: baseTs - 2000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: true },
    { id: 'smp-21', date: daysAgo(0), amount: 20, bucketId: 'campus', note: 'Nescafe Coffee', tags: ['#nescafe', '#campus'], createdAt: baseTs - 1000, updatedAt: stamp, source: 'manual', upiRef: null, unsorted: false },
  ];

  const caps = getBucketCaps(20000, { parentsCoverProtein: true });

  return {
    version: 12,
    allowance: 20000,
    theme: 'auto',
    privacyMode: false,
    preferredPayApp: 'gpay',
    autoLaunchPayOnScan: true,
    campusId: DEFAULT_CAMPUS_ID,
    activeMonth,
    isSampleData: true,
    parentsCoverProtein: true,
    updatedAt: stamp,
    deletedIds: [],
    investingChecklist: emptyInvestingChecklist(),
    transactions: sortTransactions(rawTxs),
    ringFence: {
      [activeMonth]: {
        protein: false,
        wishlist: true,
        buffer: true,
        credited: {
          wishlist: caps.wishlist,
          buffer: caps.buffer,
        },
      },
    },
    wishlistPool: 1600,
    wishlistItems: [
      { id: 'wl-pegasus', name: 'Running Shoes (Pegasus)', target: 6500, allocated: 2800, bought: false, updatedAt: stamp },
      { id: 'wl-earbuds', name: 'ANC Earbuds', target: 12000, allocated: 1400, bought: false, updatedAt: stamp },
      { id: 'wl-trip', name: 'Kasol / Goa Trip Fund', target: 8000, allocated: 1800, bought: false, updatedAt: stamp },
    ],
    bufferBalance: 4500,
    bufferTarget: 10000,
    sipBalance: 2000,
    sipMonthlyTarget: 1000,
    yuluWallet: {
      balance: 340,
      lastTopUp: yuluTopUpDate,
      ridesLogged: 8,
    },
    subscriptions: [
      { id: 'sub-spotify', name: 'Spotify Student', amount: 59, billingDay: 5, active: true, lastLoggedMonth: activeMonth, updatedAt: stamp },
      { id: 'sub-icloud', name: 'iCloud+ 50GB', amount: 75, billingDay: 12, active: true, lastLoggedMonth: activeMonth, updatedAt: stamp },
      { id: 'sub-youtube', name: 'YouTube Premium', amount: 149, billingDay: 18, active: true, lastLoggedMonth: null, updatedAt: stamp },
    ],
    parentAskItems: [
      { id: 'pa-whey', name: 'Whey Protein 1kg', category: 'Nutrition', estCost: 2200, status: 'to-ask', note: 'Prefer unflavoured / chocolate', updatedAt: stamp },
      { id: 'pa-pb', name: 'Peanut Butter & Dry Fruits', category: 'Nutrition', estCost: 650, status: 'to-ask', note: 'Monthly hostel stock', updatedAt: stamp },
      { id: 'pa-wash', name: 'Body Wash & Facewash Bulk', category: 'Essentials', estCost: 750, status: 'requested', note: 'Sent link on WhatsApp', updatedAt: stamp },
      { id: 'pa-books', name: 'Sem 4 Textbooks & Notebooks', category: 'Academics', estCost: 1100, status: 'to-ask', note: 'Before mid-sems', updatedAt: stamp },
      { id: 'pa-gear', name: 'Running Shoes / Gym Belt', category: 'Gear', estCost: 3500, status: 'got', note: 'Picked up at home', updatedAt: stamp },
    ],
    // Safe templates ONLY — pa is intentionally empty so no fake UPI IDs hit real strangers
    savedPayees: [
      { id: 'payee_nightmess', name: 'Night Mess', pa: '', pn: 'Night Mess IITD', bucketId: 'campus', tags: ['#night-mess', '#campus'], rawParams: {}, smsAliases: ['night mess'], scannedAt: null, updatedAt: stamp },
      { id: 'payee_nescafe', name: 'Nescafe IITD', pa: '', pn: 'Nescafe IITD', bucketId: 'campus', tags: ['#nescafe', '#campus'], rawParams: {}, smsAliases: ['nescafe'], scannedAt: null, updatedAt: stamp },
      { id: 'payee_sda', name: 'SDA Momos / Snacks', pa: '', pn: 'SDA Market', bucketId: 'sda', tags: ['#sda', '#momos'], rawParams: {}, smsAliases: ['sda momos'], scannedAt: null, updatedAt: stamp },
    ],
    stores: buildPresetStores('iitd', stamp),
    pendingPayment: null,
    rolloverHistory: [],
  };
}

export function ensureMonth(state, monthKey) {
  const existing = state.ringFence?.[monthKey];
  if (
    existing &&
    typeof existing.protein === 'boolean' &&
    typeof existing.wishlist === 'boolean' &&
    typeof existing.buffer === 'boolean' &&
    existing.credited &&
    typeof existing.credited.wishlist === 'number' &&
    typeof existing.credited.buffer === 'number'
  ) {
    return state;
  }
  return {
    ...state,
    ringFence: {
      ...(state.ringFence || {}),
      [monthKey]: {
        protein: Boolean(existing?.protein),
        wishlist: Boolean(existing?.wishlist),
        buffer: Boolean(existing?.buffer),
        credited: {
          wishlist: Number(existing?.credited?.wishlist) || 0,
          buffer: Number(existing?.credited?.buffer) || 0,
        },
      },
    },
  };
}

export function toggleRingFence(state, monthKey, bucketId) {
  if (!RING_FENCE_IDS.includes(bucketId)) {
    return state;
  }
  const ensured = ensureMonth(state, monthKey);
  const current = ensured.ringFence[monthKey];
  const caps = getBucketCaps(ensured.allowance, {
    parentsCoverProtein: Boolean(ensured.parentsCoverProtein),
  });
  const nextChecked = !current[bucketId];

  const nextMonthRF = {
    ...current,
    [bucketId]: nextChecked,
    credited: { ...current.credited },
  };

  let wishlistPool = ensured.wishlistPool || 0;
  let bufferBalance = ensured.bufferBalance || 0;

  if (bucketId === 'wishlist') {
    if (nextChecked) {
      const credit = caps.wishlist || 0;
      wishlistPool += credit;
      nextMonthRF.credited.wishlist = credit;
    } else {
      const prevCredit = current.credited.wishlist || 0;
      wishlistPool = Math.max(0, wishlistPool - prevCredit);
      nextMonthRF.credited.wishlist = 0;
    }
  } else if (bucketId === 'buffer') {
    if (nextChecked) {
      const credit = caps.buffer || 0;
      bufferBalance += credit;
      nextMonthRF.credited.buffer = credit;
    } else {
      const prevCredit = current.credited.buffer || 0;
      bufferBalance = Math.max(0, bufferBalance - prevCredit);
      nextMonthRF.credited.buffer = 0;
    }
  }

  return {
    ...ensured,
    updatedAt: nowISO(),
    wishlistPool,
    bufferBalance,
    ringFence: {
      ...ensured.ringFence,
      [monthKey]: nextMonthRF,
    },
  };
}

export function toggleInvestingStep(state, stepKey) {
  if (!INVESTING_STEP_KEYS.includes(stepKey)) return state;
  const cur = state.investingChecklist || emptyInvestingChecklist();
  return {
    ...state,
    updatedAt: nowISO(),
    investingChecklist: {
      cushion: Boolean(cur.cushion),
      learnBasics: Boolean(cur.learnBasics),
      directSip: Boolean(cur.directSip),
      [stepKey]: !cur[stepKey],
    },
  };
}

function normalizeRefundsList(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const r of raw) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
    const amt = Math.round(Number(r.amount) || 0);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : makeId('ref');
    if (seen.has(id)) continue;
    seen.add(id);
    const from = typeof r.from === 'string' && r.from.trim() ? r.from.trim() : 'Refund';
    const date = typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : todayISO();
    out.push({ id, amount: amt, from, date });
  }
  return out;
}

export function getRefundedTotal(tx) {
  if (!tx || !Array.isArray(tx.refunds)) return 0;
  let sum = 0;
  for (const r of tx.refunds) {
    const amt = Math.round(Number(r?.amount) || 0);
    if (Number.isFinite(amt) && amt > 0) sum += amt;
  }
  return sum;
}

export function getNetAmount(tx) {
  const gross = Math.round(Number(tx?.amount) || 0);
  if (!Number.isFinite(gross) || gross <= 0) return 0;
  return Math.max(0, gross - getRefundedTotal(tx));
}

export function addTransactionRefund(state, txId, { amount, from = 'Refund', date = todayISO() } = {}) {
  const txs = state.transactions || [];
  const target = txs.find((t) => t.id === txId);
  if (!target) {
    return { ok: false, state, refund: null, error: 'Transaction not found.' };
  }
  const remaining = getNetAmount(target);
  if (remaining <= 0) {
    return { ok: false, state, refund: null, error: 'Transaction is already fully refunded.' };
  }
  const rawAmt = Math.round(Number(amount) || 0);
  if (!Number.isFinite(rawAmt) || rawAmt <= 0) {
    return { ok: false, state, refund: null, error: 'Refund amount must be greater than ₹0.' };
  }
  const clampedAmt = Math.min(rawAmt, remaining);
  const cleanFrom = String(from || '').trim() || 'Refund';
  const cleanDate = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayISO();
  const stamp = nowISO();
  const refund = {
    id: makeId('ref'),
    amount: clampedAmt,
    from: cleanFrom,
    date: cleanDate,
  };

  const nextTxs = txs.map((tx) => {
    if (tx.id !== txId) return tx;
    return {
      ...tx,
      refunds: [...normalizeRefundsList(tx.refunds), refund],
      updatedAt: stamp,
    };
  });

  return {
    ok: true,
    state: {
      ...state,
      updatedAt: stamp,
      transactions: nextTxs,
    },
    refund,
  };
}

export function deleteTransactionRefund(state, txId, refundId) {
  const txs = state.transactions || [];
  const target = txs.find((t) => t.id === txId);
  if (!target) return state;
  const prevRefunds = normalizeRefundsList(target.refunds);
  const nextRefunds = prevRefunds.filter((r) => r.id !== refundId);
  if (nextRefunds.length === prevRefunds.length) return state;
  const stamp = nowISO();

  const nextTxs = txs.map((tx) => {
    if (tx.id !== txId) return tx;
    return {
      ...tx,
      refunds: nextRefunds,
      updatedAt: stamp,
    };
  });

  return {
    ...state,
    updatedAt: stamp,
    deletedIds: capDeletedIds([{ id: refundId, deletedAt: stamp }, ...(state.deletedIds || [])]),
    transactions: nextTxs,
  };
}

export function addTransaction(state, tx) {
  const amount = Math.round(Number(tx?.amount) || 0);
  if (amount <= 0) return state;
  const bucketId = BUCKET_MAP[tx?.bucketId] ? tx.bucketId : 'campus';
  const date = typeof tx?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(tx.date) ? tx.date : todayISO();
  const unsorted = Boolean(tx?.unsorted);
  const note = String(tx?.note || (unsorted ? `Quick spend ${formatINR(amount)}` : BUCKET_MAP[bucketId].shortName)).trim();
  const rawTags = normalizeTagsList(tx?.tags);
  const tags = unsorted && !rawTags.includes('#unsorted') ? ['#unsorted', ...rawTags] : rawTags;
  const upiRef = typeof tx?.upiRef === 'string' && tx.upiRef.trim() ? tx.upiRef.trim() : null;
  const source = TX_SOURCES.includes(tx?.source) ? tx.source : 'manual';
  const refunds = normalizeRefundsList(tx?.refunds);
  const stamp = nowISO();

  const entry = {
    id: tx?.id || makeId('tx'),
    date,
    amount,
    bucketId,
    note,
    tags,
    upiRef,
    source,
    unsorted,
    refunds,
    createdAt: Number(tx?.createdAt) || Date.now(),
    updatedAt: typeof tx?.updatedAt === 'string' ? tx.updatedAt : stamp,
  };
  if (typeof tx?.time === 'string' && tx.time.trim()) {
    entry.time = tx.time.trim();
  }

  return {
    ...state,
    updatedAt: stamp,
    transactions: sortTransactions([entry, ...(state.transactions || [])]),
  };
}

export function updateTransaction(state, id, patch) {
  const txs = state.transactions || [];
  let changed = false;
  const stamp = nowISO();
  const next = txs.map((tx) => {
    if (tx.id !== id) return tx;
    changed = true;
    const amount = patch.amount !== undefined ? Math.round(Number(patch.amount) || 0) : tx.amount;
    const bucketId = patch.bucketId && BUCKET_MAP[patch.bucketId] ? patch.bucketId : tx.bucketId;
    const date = typeof patch.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(patch.date) ? patch.date : tx.date;
    const note = patch.note !== undefined ? String(patch.note).trim() || BUCKET_MAP[bucketId].shortName : tx.note;
    const tags = patch.tags !== undefined ? normalizeTagsList(patch.tags) : tx.tags;
    const unsorted = patch.unsorted !== undefined ? Boolean(patch.unsorted) : Boolean(tx.unsorted);
    const upiRef =
      patch.upiRef !== undefined
        ? typeof patch.upiRef === 'string' && patch.upiRef.trim()
          ? patch.upiRef.trim()
          : null
        : tx.upiRef ?? null;
    const source =
      patch.source !== undefined && TX_SOURCES.includes(patch.source)
        ? patch.source
        : tx.source || 'manual';
    const refunds = patch.refunds !== undefined ? normalizeRefundsList(patch.refunds) : normalizeRefundsList(tx.refunds);
    return {
      ...tx,
      amount: amount > 0 ? amount : tx.amount,
      bucketId,
      date,
      note,
      tags,
      unsorted,
      upiRef,
      source,
      refunds,
      updatedAt: stamp,
    };
  });

  if (!changed) return state;
  return {
    ...state,
    updatedAt: stamp,
    transactions: sortTransactions(next),
  };
}

export function sortTransaction(state, id, { bucketId, note, tags } = {}) {
  const txs = state.transactions || [];
  const target = txs.find((tx) => tx.id === id);
  if (!target) return state;

  const resolvedBucket = bucketId && BUCKET_MAP[bucketId] ? bucketId : target.bucketId;
  const baseTags = tags !== undefined ? normalizeTagsList(tags) : normalizeTagsList(target.tags);
  const cleanedTags = baseTags.filter((t) => t !== '#unsorted');
  const resolvedNote =
    note !== undefined && String(note).trim()
      ? String(note).trim()
      : target.note && !/^random\b|^quick spend\b/i.test(target.note)
        ? target.note
        : BUCKET_MAP[resolvedBucket].shortName;

  return updateTransaction(state, id, {
    bucketId: resolvedBucket,
    note: resolvedNote,
    tags: cleanedTags,
    unsorted: false,
  });
}

export function deleteTransaction(state, id) {
  const txs = state.transactions || [];
  const next = txs.filter((tx) => tx.id !== id);
  if (next.length === txs.length) return state;
  const stamp = nowISO();
  return {
    ...state,
    updatedAt: stamp,
    deletedIds: capDeletedIds([{ id, deletedAt: stamp }, ...(state.deletedIds || [])]),
    transactions: next,
  };
}

// --- Yulu Wallet helpers (zero double-counting) ---

export function topUpYuluWallet(state, amount, date = todayISO(), extra = {}) {
  const amt = Math.round(Number(amount) || 0);
  if (amt <= 0) return state;
  const txDate = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayISO();
  const prevWallet = state.yuluWallet || { balance: 0, lastTopUp: null, ridesLogged: 0 };

  const withTx = addTransaction(state, {
    date: txDate,
    amount: amt,
    bucketId: 'commute',
    note: extra.note || 'Yulu Wallet Top-Up',
    tags: Array.isArray(extra.tags) && extra.tags.length ? extra.tags : ['#yulu', '#commute'],
    upiRef: extra.upiRef ?? null,
    source: extra.source || 'manual',
  });

  return {
    ...withTx,
    yuluWallet: {
      balance: Math.max(0, Math.round((prevWallet.balance || 0) + amt)),
      lastTopUp: txDate,
      ridesLogged: Math.max(0, Math.round(prevWallet.ridesLogged || 0)),
    },
  };
}

export function logYuluRide(state, fare = 20) {
  const amt = Math.max(0, Math.round(Number(fare) || 0));
  const prevWallet = state.yuluWallet || { balance: 0, lastTopUp: null, ridesLogged: 0 };
  return {
    ...state,
    updatedAt: nowISO(),
    yuluWallet: {
      balance: Math.max(0, Math.round((prevWallet.balance || 0) - amt)),
      lastTopUp: prevWallet.lastTopUp || null,
      ridesLogged: Math.max(0, Math.round((prevWallet.ridesLogged || 0) + 1)),
    },
  };
}

// --- Subscriptions helpers ---

export function addSubscription(state, sub) {
  const name = String(sub?.name || '').trim();
  const amount = Math.round(Number(sub?.amount) || 0);
  if (!name || amount <= 0) return state;
  const billingDay = Math.max(1, Math.min(31, Math.round(Number(sub?.billingDay) || 1)));
  const stamp = nowISO();
  const entry = {
    id: sub?.id || makeId('sub'),
    name,
    amount,
    billingDay,
    active: sub?.active !== undefined ? Boolean(sub.active) : true,
    lastLoggedMonth: typeof sub?.lastLoggedMonth === 'string' ? sub.lastLoggedMonth : null,
    updatedAt: stamp,
  };
  return {
    ...state,
    updatedAt: stamp,
    subscriptions: [...(state.subscriptions || []), entry],
  };
}

export function deleteSubscription(state, id) {
  const subs = state.subscriptions || [];
  const next = subs.filter((s) => s.id !== id);
  if (next.length === subs.length) return state;
  const stamp = nowISO();
  return {
    ...state,
    updatedAt: stamp,
    deletedIds: capDeletedIds([{ id, deletedAt: stamp }, ...(state.deletedIds || [])]),
    subscriptions: next,
  };
}

export function logSubscriptionExpense(state, subId, date = todayISO()) {
  const subs = state.subscriptions || [];
  const target = subs.find((s) => s.id === subId);
  if (!target) return state;
  const txDate = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayISO();
  const mk = monthKeyFromDate(txDate);
  const stamp = nowISO();

  const withTx = addTransaction(state, {
    date: txDate,
    amount: target.amount,
    bucketId: 'subscriptions',
    note: target.name,
    tags: ['#subscription'],
    source: 'manual',
  });

  return {
    ...withTx,
    updatedAt: stamp,
    subscriptions: subs.map((s) => (s.id === subId ? { ...s, lastLoggedMonth: mk, updatedAt: stamp } : s)),
  };
}

// --- Ask Parents Separately helpers ---

export function addParentAskItem(state, item) {
  const name = String(item?.name || '').trim();
  if (!name) return state;
  const category = PARENT_CATEGORIES.includes(item?.category) ? item.category : 'Essentials';
  const estCost = Math.max(0, Math.round(Number(item?.estCost) || 0));
  const status = PARENT_STATUS_ORDER.includes(item?.status) ? item.status : 'to-ask';
  const note = String(item?.note || '').trim();
  const stamp = nowISO();
  const entry = {
    id: item?.id || makeId('pa'),
    name,
    category,
    estCost,
    status,
    note,
    updatedAt: stamp,
  };
  return {
    ...state,
    updatedAt: stamp,
    parentAskItems: [...(state.parentAskItems || []), entry],
  };
}

export function cycleParentAskStatus(state, id) {
  const items = state.parentAskItems || [];
  let changed = false;
  const stamp = nowISO();
  const next = items.map((item) => {
    if (item.id !== id) return item;
    changed = true;
    const idx = PARENT_STATUS_ORDER.indexOf(item.status);
    const nextStatus = PARENT_STATUS_ORDER[(idx + 1) % PARENT_STATUS_ORDER.length];
    return { ...item, status: nextStatus, updatedAt: stamp };
  });
  if (!changed) return state;
  return { ...state, updatedAt: stamp, parentAskItems: next };
}

export function deleteParentAskItem(state, id) {
  const items = state.parentAskItems || [];
  const next = items.filter((item) => item.id !== id);
  if (next.length === items.length) return state;
  const stamp = nowISO();
  return {
    ...state,
    updatedAt: stamp,
    deletedIds: capDeletedIds([{ id, deletedAt: stamp }, ...(state.deletedIds || [])]),
    parentAskItems: next,
  };
}

export function formatParentsWhatsAppList(items) {
  const toAsk = (Array.isArray(items) ? items : []).filter((it) => it && it.status === 'to-ask');
  if (toAsk.length === 0) {
    return 'Nothing pending to ask for right now.';
  }
  const lines = ['Hi! Here are a few hostel essentials to order/send when convenient:'];
  let total = 0;
  for (const it of toAsk) {
    const cost = Math.max(0, Math.round(Number(it.estCost) || 0));
    total += cost;
    const notePart = it.note ? ` — ${it.note}` : '';
    lines.push(`• ${it.name} (${it.category}, ~${formatINR(cost)})${notePart}`);
  }
  lines.push('');
  lines.push(`Total approx: ${formatINR(total)}`);
  return lines.join('\n');
}

// --- Saved IITD Regulars & Pending Payment helpers (v5) ---

function sanitizeRawParams(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof k === 'string' && v !== undefined && v !== null && String(v).trim() !== '') {
      out[k] = String(v).trim();
    }
  }
  return out;
}

function normalizeSmsAliases(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = item.trim();
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

export function upsertSavedPayee(state, payee) {
  const name = String(payee?.name || payee?.pn || '').trim();
  if (!name) return state;
  const id = typeof payee?.id === 'string' && payee.id.trim() ? payee.id.trim() : makeId('payee');
  const bucketId = BUCKET_MAP[payee?.bucketId] ? payee.bucketId : 'campus';
  const pa = typeof payee?.pa === 'string' ? payee.pa.trim() : '';
  const pn = typeof payee?.pn === 'string' && payee.pn.trim() ? payee.pn.trim() : name;
  const tags = normalizeTagsList(payee?.tags);
  const rawParams = sanitizeRawParams(payee?.rawParams);
  const prev = Array.isArray(state.savedPayees) ? state.savedPayees : [];
  const existing = prev.find((p) => p.id === id);
  const rawQr =
    payee?.rawQr !== undefined
      ? typeof payee.rawQr === 'string' && /^upi:\/\/pay\?/i.test(payee.rawQr.trim())
        ? payee.rawQr.trim()
        : ''
      : typeof existing?.rawQr === 'string' && /^upi:\/\/pay\?/i.test(existing.rawQr.trim())
        ? existing.rawQr.trim()
        : '';
  const smsAliases =
    payee?.smsAliases !== undefined
      ? normalizeSmsAliases(payee.smsAliases)
      : normalizeSmsAliases(existing?.smsAliases);
  const scannedAt =
    payee?.scannedAt !== undefined
      ? typeof payee.scannedAt === 'string' && payee.scannedAt.trim()
        ? payee.scannedAt.trim()
        : null
      : existing?.scannedAt || null;
  const stamp = nowISO();

  const entry = {
    id,
    name,
    pa,
    pn,
    bucketId,
    tags,
    rawParams,
    rawQr,
    smsAliases,
    scannedAt,
    updatedAt: stamp,
  };

  const next = existing ? prev.map((p) => (p.id === id ? entry : p)) : [...prev, entry];

  return {
    ...state,
    updatedAt: stamp,
    savedPayees: next,
  };
}

export function shouldAutoClearPendingForSms(pendingPayment, parsedItems, nowMs = Date.now()) {
  if (!pendingPayment || typeof pendingPayment !== 'object') return false;
  const targetAmt = Math.round(Number(pendingPayment.amount) || 0);
  if (targetAmt <= 0) return false;
  const createdMs = Number(pendingPayment.createdAt);
  if (!Number.isFinite(createdMs)) return false;
  const elapsed = nowMs - createdMs;
  if (elapsed < 0 || elapsed > 15 * 60 * 1000) return false;
  if (!Array.isArray(parsedItems) || parsedItems.length === 0) return false;
  return parsedItems.some((item) => Math.round(Number(item?.amount) || 0) === targetAmt);
}

export function deleteSavedPayee(state, id) {
  const prev = Array.isArray(state.savedPayees) ? state.savedPayees : [];
  const next = prev.filter((p) => p.id !== id);
  if (next.length === prev.length) return state;
  const stamp = nowISO();
  return {
    ...state,
    updatedAt: stamp,
    deletedIds: capDeletedIds([{ id, deletedAt: stamp }, ...(state.deletedIds || [])]),
    savedPayees: next,
  };
}

// --- Campus Store QR Directory & Pending Intent Helpers (v12) ---

function normalizeCampusId(raw) {
  if (typeof raw !== 'string') return DEFAULT_CAMPUS_ID;
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || DEFAULT_CAMPUS_ID;
}

function normalizeStoreRawUri(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return /^upi:\/\/pay\?/i.test(trimmed) ? trimmed : '';
}

function normalizeStoreEntry(s, fallbackCampusId = DEFAULT_CAMPUS_ID, fallbackStamp = nowISO()) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  const name = String(s.name || s.payeeName || '').trim();
  if (!name) return null;
  const id = typeof s.id === 'string' && s.id.trim() ? s.id.trim() : makeId('store');
  const category = BUCKET_MAP[s.category] ? s.category : (BUCKET_MAP[s.bucketId] ? s.bucketId : 'campus');
  const campusId = normalizeCampusId(s.campusId || fallbackCampusId);
  const upiUriRaw = normalizeStoreRawUri(s.upiUriRaw ?? s.rawQr ?? '');
  const payeeName = String(s.payeeName || s.pn || name).trim();
  const vpa = typeof (s.vpa ?? s.pa) === 'string' ? String(s.vpa ?? s.pa).trim() : '';
  const lastUsedAt = typeof s.lastUsedAt === 'string' && s.lastUsedAt.trim() ? s.lastUsedAt.trim() : null;
  const tapCount = Math.max(0, Math.round(Number(s.tapCount) || 0));
  const tags = normalizeTagsList(s.tags);
  const smsAliases = normalizeSmsAliases(s.smsAliases);
  const rawParams = sanitizeRawParams(s.rawParams);
  const updatedAt = typeof s.updatedAt === 'string' && tsOf(s.updatedAt) > 0 ? s.updatedAt : fallbackStamp;

  return {
    id,
    name,
    category,
    campusId,
    upiUriRaw,
    payeeName,
    vpa,
    lastUsedAt,
    tapCount,
    tags,
    smsAliases,
    rawParams,
    updatedAt,
  };
}

export function upsertStore(state, store) {
  const name = String(store?.name || store?.payeeName || '').trim();
  if (!name) return state;
  const prev = Array.isArray(state.stores) ? state.stores : [];
  const id = typeof store?.id === 'string' && store.id.trim() ? store.id.trim() : makeId('store');
  const existing = prev.find((s) => s.id === id);
  const stamp = nowISO();

  const rawCategory = store?.category ?? store?.bucketId ?? existing?.category ?? 'campus';
  const category = BUCKET_MAP[rawCategory] ? rawCategory : 'campus';
  const campusId = normalizeCampusId(store?.campusId ?? existing?.campusId ?? state.campusId ?? DEFAULT_CAMPUS_ID);
  const upiUriRaw =
    store?.upiUriRaw !== undefined
      ? normalizeStoreRawUri(store.upiUriRaw)
      : store?.rawQr !== undefined
        ? normalizeStoreRawUri(store.rawQr)
        : normalizeStoreRawUri(existing?.upiUriRaw || '');
  const vpa =
    store?.vpa !== undefined
      ? String(store.vpa || '').trim()
      : store?.pa !== undefined
        ? String(store.pa || '').trim()
        : String(existing?.vpa || '').trim();
  const payeeName = String(store?.payeeName || store?.pn || existing?.payeeName || name).trim();
  const lastUsedAt =
    store?.lastUsedAt !== undefined
      ? typeof store.lastUsedAt === 'string' && store.lastUsedAt.trim()
        ? store.lastUsedAt.trim()
        : null
      : existing?.lastUsedAt || null;
  const tapCount =
    store?.tapCount !== undefined
      ? Math.max(0, Math.round(Number(store.tapCount) || 0))
      : Math.max(0, Math.round(Number(existing?.tapCount) || 0));
  const tags = store?.tags !== undefined ? normalizeTagsList(store.tags) : normalizeTagsList(existing?.tags);
  const smsAliases =
    store?.smsAliases !== undefined
      ? normalizeSmsAliases(store.smsAliases)
      : normalizeSmsAliases(existing?.smsAliases);
  const rawParams =
    store?.rawParams !== undefined
      ? sanitizeRawParams(store.rawParams)
      : sanitizeRawParams(existing?.rawParams);

  const entry = {
    id,
    name,
    category,
    campusId,
    upiUriRaw,
    payeeName,
    vpa,
    lastUsedAt,
    tapCount,
    tags,
    smsAliases,
    rawParams,
    updatedAt: stamp,
  };

  const next = existing ? prev.map((s) => (s.id === id ? entry : s)) : [...prev, entry];
  return {
    ...state,
    updatedAt: stamp,
    stores: next,
  };
}

export function deleteStore(state, id) {
  const prev = Array.isArray(state.stores) ? state.stores : [];
  const next = prev.filter((s) => s.id !== id);
  if (next.length === prev.length) return state;
  const stamp = nowISO();
  return {
    ...state,
    updatedAt: stamp,
    deletedIds: capDeletedIds([{ id, deletedAt: stamp }, ...(state.deletedIds || [])]),
    stores: next,
  };
}

export function recordStoreTap(state, storeId, nowIso = nowISO()) {
  const prev = Array.isArray(state.stores) ? state.stores : [];
  let changed = false;
  const next = prev.map((s) => {
    if (s.id !== storeId) return s;
    changed = true;
    return {
      ...s,
      tapCount: Math.max(0, Math.round(Number(s.tapCount) || 0)) + 1,
      lastUsedAt: nowIso,
      updatedAt: nowIso,
    };
  });
  if (!changed) return state;
  return {
    ...state,
    updatedAt: nowIso,
    stores: next,
  };
}

export function loadCampusPreset(
  state,
  campusId = DEFAULT_CAMPUS_ID,
  { overwrite = false, customPreset = null } = {}
) {
  const stamp = nowISO();
  const targetCampusId = normalizeCampusId(customPreset?.id || campusId);
  let incoming;
  if (customPreset && Array.isArray(customPreset.stores)) {
    incoming = customPreset.stores
      .map((s) =>
        normalizeStoreEntry(
          {
            ...s,
            campusId: targetCampusId,
            upiUriRaw: '',
            vpa: '',
            lastUsedAt: null,
            tapCount: 0,
            rawParams: {},
          },
          targetCampusId,
          stamp
        )
      )
      .filter(Boolean);
  } else {
    if (!getCampusPreset(targetCampusId)) return state;
    incoming = buildPresetStores(targetCampusId, stamp);
  }

  const prev = Array.isArray(state.stores) ? state.stores : [];
  const next = overwrite ? [...incoming] : [...prev];
  if (!overwrite) {
    const existingIds = new Set(prev.map((s) => s.id));
    for (const store of incoming) {
      if (!existingIds.has(store.id)) {
        next.push(store);
        existingIds.add(store.id);
      }
    }
  }

  return {
    ...state,
    campusId: targetCampusId,
    updatedAt: stamp,
    stores: next,
  };
}

function normalizePayAppName(raw) {
  const key = String(raw || '').trim().toLowerCase();
  if (key === 'phonepe') return 'PhonePe';
  if (key === 'paytm') return 'Paytm';
  return 'GPay';
}

function normalizePendingStatus(raw) {
  const key = String(raw || '').trim().toLowerCase();
  if (key === 'matched' || key === 'expired' || key === 'awaiting_sms') return key;
  return 'awaiting_sms';
}

export function isPendingPaymentActive(pending, nowMs = Date.now(), ttlMs = PENDING_PAYMENT_TTL_MS) {
  if (!pending || typeof pending !== 'object') return false;
  if (pending.status === 'expired' || pending.status === 'matched') return false;
  const createdMs = Number(pending.createdAt);
  if (!Number.isFinite(createdMs) || createdMs <= 0) return false;
  const effectiveTtl = Number.isFinite(Number(pending.ttlMs)) && Number(pending.ttlMs) > 0
    ? Number(pending.ttlMs)
    : ttlMs;
  const elapsed = nowMs - createdMs;
  return elapsed >= -60000 && elapsed <= effectiveTtl;
}

export function setPendingPayment(state, pending) {
  if (!pending || typeof pending !== 'object') {
    return { ...state, pendingPayment: null };
  }
  const amount = Math.max(0, Math.round(Number(pending.amount) || 0));
  const storeId = typeof pending.storeId === 'string' && pending.storeId.trim() ? pending.storeId.trim() : null;
  const rawName = String(pending.storeName || pending.payeeName || pending.name || '').trim();
  const status = normalizePendingStatus(pending.status);
  const allowZero = Boolean(storeId || rawName || status === 'awaiting_sms');
  if (amount <= 0 && !allowZero) return state;

  const rawBucket = pending.category || pending.bucketId;
  const bucketId = BUCKET_MAP[rawBucket] ? rawBucket : 'campus';
  const storeName = rawName || BUCKET_MAP[bucketId].shortName;
  const pa = typeof (pending.pa ?? pending.vpa) === 'string' ? String(pending.pa ?? pending.vpa).trim() : '';
  const note = String(pending.note || storeName).trim();
  const tags = normalizeTagsList(pending.tags);
  const app = normalizePayAppName(pending.app);
  const createdAt = Number.isFinite(Number(pending.createdAt)) ? Number(pending.createdAt) : Date.now();
  const ttlMs = Number.isFinite(Number(pending.ttlMs)) && Number(pending.ttlMs) > 0
    ? Number(pending.ttlMs)
    : PENDING_PAYMENT_TTL_MS;

  return {
    ...state,
    pendingPayment: {
      id: typeof pending.id === 'string' && pending.id.trim() ? pending.id.trim() : makeId('pend'),
      storeId,
      storeName,
      category: bucketId,
      amount,
      payeeName: storeName,
      pa,
      bucketId,
      note,
      tags,
      app,
      status,
      createdAt,
      ttlMs,
    },
  };
}

export function createPendingStoreIntent(
  state,
  store,
  { app = 'gpay', nowMs = Date.now(), ttlMs = PENDING_PAYMENT_TTL_MS } = {}
) {
  if (!store || typeof store !== 'object') return state;
  const iso = new Date(nowMs).toISOString();
  const tapped = store.id ? recordStoreTap(state, store.id, iso) : state;
  return setPendingPayment(tapped, {
    storeId: store.id || null,
    storeName: store.name || store.payeeName || 'Campus Store',
    category: store.category || store.bucketId || 'campus',
    payeeName: store.payeeName || store.name || 'Campus Store',
    pa: store.vpa || store.pa || '',
    amount: 0,
    note: store.name || store.payeeName || 'Campus Store',
    tags: Array.isArray(store.tags) ? store.tags : [],
    app,
    status: 'awaiting_sms',
    createdAt: nowMs,
    ttlMs,
  });
}

export function confirmPendingPayment(state, refDate = new Date(), overrideAmount = null) {
  const pending = state.pendingPayment;
  if (!pending || typeof pending !== 'object') {
    return { state, tx: null };
  }
  const finalAmount = overrideAmount !== null && overrideAmount !== undefined
    ? Math.round(Number(overrideAmount) || 0)
    : Math.round(Number(pending.amount) || 0);
  if (finalAmount <= 0) {
    return { state, tx: null };
  }
  const txId = makeId('tx');
  const stamp = nowISO();
  const bucketId = BUCKET_MAP[pending.category || pending.bucketId]
    ? (pending.category || pending.bucketId)
    : 'campus';
  const withTx = addTransaction(state, {
    id: txId,
    date: todayISO(refDate),
    amount: finalAmount,
    bucketId,
    note: pending.note || pending.storeName || pending.payeeName || BUCKET_MAP[bucketId]?.shortName || 'UPI Payment',
    tags: pending.tags || [],
    source: 'upi-pay',
    upiRef: null,
    updatedAt: stamp,
  });
  const tx = withTx.transactions.find((t) => t.id === txId) || null;
  return {
    state: {
      ...withTx,
      updatedAt: stamp,
      pendingPayment: null,
    },
    tx,
  };
}

export function cancelPendingPayment(state) {
  if (!state.pendingPayment) return state;
  return {
    ...state,
    pendingPayment: null,
  };
}

export function ingestExpenseSmsWithPendingMatch(
  state,
  parsedSms,
  { nowMs = Date.now(), ttlMs = PENDING_PAYMENT_TTL_MS } = {}
) {
  const amount = Math.round(Number(parsedSms?.amount) || 0);
  if (!parsedSms || typeof parsedSms !== 'object' || !Number.isFinite(amount) || amount <= 0) {
    return {
      ok: false,
      status: 'ignored',
      reason: 'invalid_sms',
      state,
      tx: null,
      toast: 'No debit amount found in SMS',
    };
  }

  const refRaw = parsedSms.refId ?? parsedSms.upiRef ?? null;
  const refId = typeof refRaw === 'string' && refRaw.trim() ? refRaw.trim() : null;
  if (refId) {
    const refLower = refId.toLowerCase();
    const dup = (state.transactions || []).some(
      (tx) => typeof tx?.upiRef === 'string' && tx.upiRef.trim().toLowerCase() === refLower
    );
    if (dup) {
      return {
        ok: false,
        status: 'duplicate',
        reason: 'duplicate_ref',
        refId,
        state,
        tx: null,
        toast: 'Already logged (duplicate UPI Ref)',
      };
    }
  }

  const checkTs = Number.isFinite(Number(parsedSms.timestamp)) && Number(parsedSms.timestamp) > 0
    ? Number(parsedSms.timestamp)
    : nowMs;
  const date =
    typeof parsedSms.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsedSms.date)
      ? parsedSms.date
      : todayISO(new Date(checkTs));

  const pending = state.pendingPayment;
  const hadPending = Boolean(pending && typeof pending === 'object');
  const activeMatch = isPendingPaymentActive(pending, checkTs, ttlMs);
  const txId = makeId('tx');
  const stamp = new Date(checkTs).toISOString();

  if (activeMatch) {
    const category = BUCKET_MAP[pending.category || pending.bucketId]
      ? (pending.category || pending.bucketId)
      : 'campus';
    const storeName = String(pending.storeName || pending.payeeName || BUCKET_MAP[category].shortName).trim();
    const tags = normalizeTagsList([...(Array.isArray(pending.tags) ? pending.tags : []), '#upi']).filter(
      (t) => t !== '#unsorted'
    );
    const appLabel = normalizePayAppName(pending.app);
    const withTx = addTransaction(state, {
      id: txId,
      date,
      amount,
      bucketId: category,
      note: storeName,
      tags,
      upiRef: refId,
      source: 'upi-sms',
      unsorted: false,
      updatedAt: stamp,
    });
    const tx = withTx.transactions.find((t) => t.id === txId) || null;
    const nextState = {
      ...withTx,
      updatedAt: stamp,
      pendingPayment: null,
    };
    return {
      ok: true,
      status: 'matched_pending',
      matchedStoreId: pending.storeId || null,
      storeName,
      category,
      tx,
      state: nextState,
      toast: `Logged ${formatINR(amount)} at ${storeName} via ${appLabel} SMS`,
    };
  }

  const fallbackBucket =
    parsedSms.bucketId && BUCKET_MAP[parsedSms.bucketId] ? parsedSms.bucketId : 'campus';
  const fallbackNote = String(parsedSms.merchantHint || parsedSms.merchant || 'UPI Payment').trim();
  const withTx = addTransaction(state, {
    id: txId,
    date,
    amount,
    bucketId: fallbackBucket,
    note: fallbackNote,
    tags: ['#unsorted', '#upi'],
    upiRef: refId,
    source: 'upi-sms',
    unsorted: true,
    updatedAt: stamp,
  });
  const tx = withTx.transactions.find((t) => t.id === txId) || null;
  const nextState = {
    ...withTx,
    updatedAt: stamp,
    pendingPayment: null,
  };
  return {
    ok: true,
    status: hadPending ? 'expired_fallback_unsorted' : 'no_pending_unsorted',
    matchedStoreId: null,
    storeName: null,
    category: fallbackBucket,
    tx,
    state: nextState,
    toast: hadPending
      ? `Pending intent expired — logged ${formatINR(amount)} as Unsorted`
      : `Logged ${formatINR(amount)} as Unsorted`,
  };
}

export function computeMonthMetrics(state, monthKey = state.activeMonth, refDate = new Date()) {
  const allowance = Math.round(Number(state.allowance) || 0);
  const parentsCoverProtein = Boolean(state.parentsCoverProtein);
  const caps = getBucketCaps(allowance, { parentsCoverProtein });
  const totalCap = BUCKETS.reduce((s, b) => s + (caps[b.id] || 0), 0);
  const monthTxs = sortTransactions(
    (state.transactions || []).filter((tx) => monthKeyFromDate(tx.date) === monthKey)
  );

  const spentByBucket = Object.fromEntries(BUCKETS.map((b) => [b.id, 0]));
  const countByBucket = Object.fromEntries(BUCKETS.map((b) => [b.id, 0]));
  let totalSpent = 0;
  let totalRefunded = 0;

  for (const tx of monthTxs) {
    const netAmt = getNetAmount(tx);
    const refAmt = Math.min(Math.round(Number(tx.amount) || 0), getRefundedTotal(tx));
    if (spentByBucket[tx.bucketId] !== undefined) {
      spentByBucket[tx.bucketId] += netAmt;
      countByBucket[tx.bucketId] += 1;
    }
    totalSpent += netAmt;
    totalRefunded += refAmt;
  }

  const bucketStats = BUCKETS.map((b) => {
    const cap = caps[b.id] || 0;
    const spent = spentByBucket[b.id] || 0;
    const remaining = cap - spent;
    const pct = cap > 0 ? (spent / cap) * 100 : spent > 0 ? 100 : 0;
    return {
      id: b.id,
      name: b.name,
      shortName: b.shortName,
      group: b.group,
      icon: b.icon,
      cap,
      spent,
      remaining,
      pct,
      over: spent > cap,
      count: countByBucket[b.id] || 0,
    };
  });

  const ringFenceState = state.ringFence?.[monthKey] || emptyMonthRingFence();
  const ringFenceTotal = getRingFenceTotal(caps);
  const ringFenceCheckedCount = RING_FENCE_IDS.filter((id) => Boolean(ringFenceState[id])).length;

  // Daily Routines (strictly CAMPUS_IDS, excluding Party Pot!)
  const dailyRoutineCap = CAMPUS_IDS.reduce((s, id) => s + (caps[id] || 0), 0);
  const dailyRoutineSpent = CAMPUS_IDS.reduce((s, id) => s + (spentByBucket[id] || 0), 0);
  const dailyRoutineRemaining = dailyRoutineCap - dailyRoutineSpent;

  // Total Discretionary (parties + CAMPUS_IDS) for month-end rollover
  const discretionaryCap = DISCRETIONARY_IDS.reduce((s, id) => s + (caps[id] || 0), 0);
  const discretionarySpent = DISCRETIONARY_IDS.reduce((s, id) => s + (spentByBucket[id] || 0), 0);
  const discretionaryRemaining = discretionaryCap - discretionarySpent;

  const rolloverBreakdown = {};
  let rolloverEligible = 0;
  for (const id of DISCRETIONARY_IDS) {
    const unspent = Math.max(0, (caps[id] || 0) - (spentByBucket[id] || 0));
    rolloverBreakdown[id] = unspent;
    rolloverEligible += unspent;
  }

  const ref = toLocalDate(refDate);
  const refISO = toLocalISO(ref);
  const refMonth = refISO.slice(0, 7);
  const daysInMonth = daysInMonthOf(monthKey);

  let daysRemaining;
  let elapsedDays;
  let weekAnchor;
  if (monthKey === refMonth) {
    const todayDay = ref.getDate();
    elapsedDays = todayDay;
    daysRemaining = Math.max(1, daysInMonth - todayDay + 1);
    weekAnchor = ref;
  } else if (monthKey < refMonth) {
    elapsedDays = daysInMonth;
    daysRemaining = 0;
    const [y, m] = monthKey.split('-').map(Number);
    weekAnchor = new Date(y, m - 1, daysInMonth);
  } else {
    elapsedDays = 0;
    daysRemaining = daysInMonth;
    const [y, m] = monthKey.split('-').map(Number);
    weekAnchor = new Date(y, m - 1, 1);
  }

  // Unlogged active subscriptions reserve funds out of remaining daily-routine pacing
  const unloggedSubsTotal = (state.subscriptions || [])
    .filter((s) => s && s.active !== false && s.lastLoggedMonth !== monthKey)
    .reduce((sum, s) => sum + Math.max(0, Math.round(Number(s.amount) || 0)), 0);

  // Locked start-of-day daily budget minus today's routine spend (1-for-1 drop!)
  const campusIdSet = new Set(CAMPUS_IDS);
  let todayRoutineSpent = 0;
  if (monthKey === refMonth) {
    for (const tx of monthTxs) {
      if (tx.date === refISO && campusIdSet.has(tx.bucketId)) {
        todayRoutineSpent += getNetAmount(tx);
      }
    }
  }
  const spentBeforeToday = dailyRoutineSpent - todayRoutineSpent;
  let dailyBudgetToday = 0;
  let safeToSpendToday = 0;
  let overTodayBy = 0;
  if (monthKey >= refMonth) {
    const startOfDayRoutineRem = dailyRoutineCap - spentBeforeToday - unloggedSubsTotal;
    dailyBudgetToday = Math.max(0, Math.round(startOfDayRoutineRem / Math.max(1, daysRemaining)));
    const safeToSpendTodayRaw = dailyBudgetToday - todayRoutineSpent;
    safeToSpendToday = Math.max(0, safeToSpendTodayRaw);
    overTodayBy = safeToSpendTodayRaw < 0 ? Math.abs(safeToSpendTodayRaw) : 0;
  }
  const safeToSpendExact = safeToSpendToday;
  const safeToSpendRounded = Math.round(safeToSpendExact / 50) * 50;

  // Copilot-style cumulative pacing curve (day 1..currentDay)
  const routineSpendByDay = new Float64Array(daysInMonth + 1);
  for (const tx of monthTxs) {
    if (!campusIdSet.has(tx.bucketId)) continue;
    const dom = Number(tx.date.slice(8, 10));
    if (dom >= 1 && dom <= daysInMonth) {
      routineSpendByDay[dom] += getNetAmount(tx);
    }
  }
  const currentDay = monthKey < refMonth ? daysInMonth : monthKey > refMonth ? 0 : ref.getDate();
  const pacingSeries = [];
  let cumActual = 0;
  for (let day = 1; day <= currentDay; day += 1) {
    cumActual += routineSpendByDay[day];
    pacingSeries.push({
      day,
      actual: Math.round(cumActual),
      ideal: Math.round((dailyRoutineCap * day) / Math.max(1, daysInMonth)),
    });
  }

  const perDayFor = (rem) =>
    monthKey < refMonth ? 0 : Math.max(0, Math.round(rem / Math.max(1, daysRemaining)));

  const otherCap = DAILY_OTHER_IDS.reduce((s, id) => s + (caps[id] || 0), 0);
  const otherSpent = DAILY_OTHER_IDS.reduce((s, id) => s + (spentByBucket[id] || 0), 0);
  const otherRem = otherCap - otherSpent;
  const campusRem = (caps.campus || 0) - (spentByBucket.campus || 0);
  const sdaRem = (caps.sda || 0) - (spentByBucket.sda || 0);
  const partyCap = caps.parties || 0;
  const partySpent = spentByBucket.parties || 0;
  const partyRemaining = partyCap - partySpent;

  const routineSummary = {
    campusMess: {
      label: 'Campus & Mess',
      bucketIds: ['campus'],
      cap: caps.campus || 0,
      spent: spentByBucket.campus || 0,
      remaining: campusRem,
      perDay: perDayFor(campusRem),
    },
    sdaFood: {
      label: 'SDA & Delivery',
      bucketIds: ['sda'],
      cap: caps.sda || 0,
      spent: spentByBucket.sda || 0,
      remaining: sdaRem,
      perDay: perDayFor(sdaRem),
    },
    partyRoutine: {
      label: 'Party Routine',
      bucketIds: ['parties'],
      cap: partyCap,
      spent: partySpent,
      remaining: partyRemaining,
      nightsLeft: Math.max(0, Math.floor(partyRemaining / 1500)),
    },
    dailyOther: {
      label: 'Auto, Essentials & Subs',
      bucketIds: [...DAILY_OTHER_IDS],
      cap: otherCap,
      spent: otherSpent,
      remaining: otherRem,
      perDay: perDayFor(otherRem),
    },
  };

  let projectedMonthEndSurplus;
  if (monthKey < refMonth) {
    projectedMonthEndSurplus = Math.round(discretionaryRemaining);
  } else if (monthKey > refMonth || elapsedDays === 0) {
    projectedMonthEndSurplus = Math.round(discretionaryCap);
  } else {
    const dailyRunRate = discretionarySpent / Math.max(1, elapsedDays);
    projectedMonthEndSurplus = Math.round(discretionaryCap - dailyRunRate * daysInMonth);
  }

  const savedWishlist = ringFenceState.wishlist ? ringFenceState.credited?.wishlist || caps.wishlist || 0 : 0;
  const savedBuffer = ringFenceState.buffer ? ringFenceState.credited?.buffer || caps.buffer || 0 : 0;
  const projectedSavings = savedWishlist + savedBuffer + Math.max(0, projectedMonthEndSurplus);
  const savingsRate = allowance > 0 ? Math.min(100, Math.max(0, Math.round((projectedSavings / allowance) * 100))) : 0;

  // Weekly campus safe-spend pace
  const weekBounds = getWeekBounds(weekAnchor);
  const weekDaySet = new Set(weekBounds.days);
  const discretionaryIdSet = new Set(DISCRETIONARY_IDS);
  const weeklyTarget = getWeeklyCampusTarget(allowance, caps);

  let weeklyCampusSpent = 0;
  const dailyTotals = Object.fromEntries(weekBounds.days.map((d) => [d, { spent: 0, discretionarySpent: 0 }]));

  for (const tx of state.transactions || []) {
    const amt = getNetAmount(tx);
    if (weekDaySet.has(tx.date)) {
      if (campusIdSet.has(tx.bucketId)) {
        weeklyCampusSpent += amt;
      }
      dailyTotals[tx.date].spent += amt;
      if (discretionaryIdSet.has(tx.bucketId)) {
        dailyTotals[tx.date].discretionarySpent += amt;
      }
    }
  }

  const weeklyRemaining = weeklyTarget - weeklyCampusSpent;
  const weeklyPct = weeklyTarget > 0 ? (weeklyCampusSpent / weeklyTarget) * 100 : weeklyCampusSpent > 0 ? 100 : 0;
  const weeklyStatus = weeklyPct > 100 ? 'over' : weeklyPct > 80 ? 'watch' : 'on-pace';

  const weeklyCampus = {
    target: weeklyTarget,
    spent: weeklyCampusSpent,
    remaining: weeklyRemaining,
    pct: weeklyPct,
    over: weeklyCampusSpent > weeklyTarget,
    status: weeklyStatus,
    start: weekBounds.start,
    end: weekBounds.end,
    days: weekBounds.days,
  };

  // Party pot
  const partyPot = {
    cap: partyCap,
    spent: partySpent,
    remaining: partyRemaining,
    pct: partyCap > 0 ? (partySpent / partyCap) * 100 : partySpent > 0 ? 100 : 0,
    over: partySpent > partyCap,
    nightsLeft: Math.max(0, Math.floor(partyRemaining / 1500)),
    nightCost: 1500,
  };

  // Daily bars (Mon-Sun)
  const dailyBars = weekBounds.days.map((date, idx) => ({
    date,
    label: DAY_LABELS_SHORT[idx],
    letter: DAY_LETTERS[idx],
    dayNum: Number(date.slice(8, 10)),
    spent: dailyTotals[date].spent,
    discretionarySpent: dailyTotals[date].discretionarySpent,
    isToday: date === refISO,
    isFuture: date > refISO,
  }));

  // Weekly bars (W1-W4) for active month
  const weekRanges = [
    { label: 'W1', start: 1, end: 7, range: '1–7' },
    { label: 'W2', start: 8, end: 14, range: '8–14' },
    { label: 'W3', start: 15, end: 21, range: '15–21' },
    { label: 'W4', start: 22, end: daysInMonth, range: `22–${daysInMonth}` },
  ];
  const weeklyBars = weekRanges.map((wr) => {
    let spent = 0;
    let campusSpent = 0;
    for (const tx of monthTxs) {
      const dom = Number(tx.date.slice(8, 10));
      if (dom >= wr.start && dom <= wr.end) {
        const amt = getNetAmount(tx);
        spent += amt;
        if (campusIdSet.has(tx.bucketId)) campusSpent += amt;
      }
    }
    const pct = weeklyTarget > 0 ? (campusSpent / weeklyTarget) * 100 : campusSpent > 0 ? 100 : 0;
    return {
      label: wr.label,
      range: wr.range,
      spent,
      campusSpent,
      target: weeklyTarget,
      pct,
      over: campusSpent > weeklyTarget,
    };
  });

  // Tag leak breakdown (net of refunds)
  const tagMap = new Map();
  for (const tx of monthTxs) {
    const amt = getNetAmount(tx);
    for (const rawTag of tx.tags || []) {
      const tag = normalizeTag(rawTag);
      if (!tag) continue;
      const cur = tagMap.get(tag) || { tag, spent: 0, count: 0 };
      cur.spent += amt;
      cur.count += 1;
      tagMap.set(tag, cur);
    }
  }
  const tagBreakdown = Array.from(tagMap.values())
    .sort((a, b) => b.spent - a.spent || b.count - a.count || a.tag.localeCompare(b.tag))
    .map((entry) => ({
      ...entry,
      pct: totalSpent > 0 ? Math.round((entry.spent / totalSpent) * 100) : 0,
    }));

  const unsortedTxs = monthTxs.filter((tx) => Boolean(tx.unsorted));
  const todayTxs = sortTransactions((state.transactions || []).filter((tx) => tx.date === refISO));

  const yuluBalance = Math.max(0, Math.round(Number(state.yuluWallet?.balance) || 0));
  const subscriptionsMonthlyTotal = (state.subscriptions || [])
    .filter((s) => s && s.active !== false)
    .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  const parentAskSavingsTotal = (state.parentAskItems || []).reduce(
    (sum, it) => sum + Math.max(0, Number(it?.estCost) || 0),
    0
  );

  // Monarch-style 5-node cash flow Sankey (strictly sums to allowance when outflow <= allowance)
  const sankeyRingFenced = (spentByBucket.protein || 0) + savedWishlist + savedBuffer;
  const sankeyFood = (spentByBucket.campus || 0) + (spentByBucket.sda || 0);
  const sankeyParties = spentByBucket.parties || 0;
  const sankeyEssentials = otherSpent;
  const sankeyOutflow = sankeyRingFenced + sankeyFood + sankeyParties + sankeyEssentials;
  const sankeySurplus = Math.max(0, allowance - sankeyOutflow);
  const sankeyOverspent = Math.max(0, sankeyOutflow - allowance);
  const pctOf = (amt) => (allowance > 0 ? Math.round((amt / allowance) * 100) : 0);

  const sankeyFlow = {
    totalInflow: allowance,
    overspent: sankeyOverspent,
    nodes: [
      { id: 'ringfenced', label: 'Ring-Fenced', amount: sankeyRingFenced, pct: pctOf(sankeyRingFenced), colorKey: 'sage' },
      { id: 'food', label: 'Food & Mess', amount: sankeyFood, pct: pctOf(sankeyFood), colorKey: 'ink' },
      { id: 'parties', label: 'Parties & Out', amount: sankeyParties, pct: pctOf(sankeyParties), colorKey: 'terracotta' },
      { id: 'essentials', label: 'Auto & Essentials', amount: sankeyEssentials, pct: pctOf(sankeyEssentials), colorKey: 'amber' },
      { id: 'surplus', label: 'Surplus', amount: sankeySurplus, pct: pctOf(sankeySurplus), colorKey: 'muted' },
    ],
  };

  return {
    allowance,
    caps,
    monthTxs,
    bucketStats,
    totalSpent,
    totalRefunded,
    totalCap,
    totalRemaining: totalCap - totalSpent,
    ringFenceTotal,
    ringFenceCheckedCount,
    ringFenceState,
    weeklyCampus,
    partyPot,
    dailyBars,
    weeklyBars,
    tagBreakdown,
    safeToSpendToday,
    safeToSpendExact,
    safeToSpendRounded,
    dailyBudgetToday,
    todayRoutineSpent,
    overTodayBy,
    unloggedSubsTotal,
    pacingSeries,
    sankeyFlow,
    dailyRoutineCap,
    dailyRoutineSpent,
    dailyRoutineRemaining,
    routineSummary,
    unsortedTxs,
    todayTxs,
    discretionaryCap,
    discretionarySpent,
    discretionaryRemaining,
    projectedMonthEndSurplus,
    savingsRate,
    rolloverEligible,
    rolloverBreakdown,
    dailySafeGuide: Math.round(dailyRoutineCap / Math.max(1, daysInMonth)),
    daysInMonth,
    daysRemaining,
    parentsCoverProtein,
    yuluBalance,
    subscriptionsMonthlyTotal,
    parentAskSavingsTotal,
  };
}

export function performMonthEndRollover(state, monthKey = state.activeMonth, rolloverDate = new Date()) {
  const metrics = computeMonthMetrics(state, monthKey, rolloverDate);
  const rolloverAmount = metrics.rolloverEligible;
  const breakdown = { ...metrics.rolloverBreakdown };
  const date = todayISO(rolloverDate);
  const nextKey = nextMonthKey(monthKey);
  const stamp = nowISO();

  const historyEntry = {
    month: monthKey,
    amount: rolloverAmount,
    breakdown,
    date,
    updatedAt: stamp,
  };

  const nextState = {
    ...state,
    updatedAt: stamp,
    activeMonth: nextKey,
    wishlistPool: (state.wishlistPool || 0) + rolloverAmount,
    rolloverHistory: [historyEntry, ...(state.rolloverHistory || [])],
    ringFence: {
      ...(state.ringFence || {}),
      [nextKey]: emptyMonthRingFence(),
    },
  };

  return {
    state: nextState,
    rolloverAmount,
    breakdown,
  };
}

function mergeArrayByKey(localArr, remoteArr, keyField, deletedMap) {
  const map = new Map();
  const upsert = (item, isRemote) => {
    if (!item || typeof item !== 'object') return;
    const key = item[keyField];
    if (!key) return;
    const deletedAt = deletedMap ? deletedMap.get(key)?.deletedAt : null;
    if (deletedAt && tsOf(deletedAt) > tsOf(item.updatedAt)) return;

    const prev = map.get(key);
    if (!prev) {
      map.set(key, item);
      return;
    }
    const prevTs = tsOf(prev.updatedAt);
    const curTs = tsOf(item.updatedAt);
    if (curTs > prevTs) {
      map.set(key, item);
    } else if (curTs === prevTs && isRemote && !item.updatedAt && !prev.updatedAt) {
      map.set(key, item);
    }
  };

  for (const item of Array.isArray(localArr) ? localArr : []) upsert(item, false);
  for (const item of Array.isArray(remoteArr) ? remoteArr : []) upsert(item, true);
  return Array.from(map.values());
}

export function mergeStates(localState, remoteState) {
  const local = localState ? validateAndNormalizeState(localState) : createEmptyState();
  const remote = remoteState ? validateAndNormalizeState(remoteState) : createEmptyState();

  // Merge deletedIds tombstones (keep latest deletedAt, cap 300)
  const deletedIds = capDeletedIds([...(local.deletedIds || []), ...(remote.deletedIds || [])]);
  const deletedMap = new Map(deletedIds.map((d) => [d.id, d]));

  // Union transactions by id with tombstone + newer updatedAt win + tombstone-aware refund union
  const txMap = new Map();
  const mergeRefunds = (a, b) => {
    const rMap = new Map();
    for (const r of [...normalizeRefundsList(a), ...normalizeRefundsList(b)]) {
      if (deletedMap.has(r.id)) continue; // deleted refund never resurrects
      if (!rMap.has(r.id)) rMap.set(r.id, r);
    }
    return Array.from(rMap.values());
  };
  const applyTx = (tx) => {
    if (!tx || !tx.id) return;
    const del = deletedMap.get(tx.id);
    if (del && tsOf(del.deletedAt) > tsOf(tx.updatedAt)) return;
    const existing = txMap.get(tx.id);
    if (!existing) {
      txMap.set(tx.id, { ...tx, refunds: mergeRefunds(tx.refunds, []) });
      return;
    }
    const winner = tsOf(tx.updatedAt) > tsOf(existing.updatedAt) ? tx : existing;
    txMap.set(tx.id, {
      ...winner,
      refunds: mergeRefunds(existing.refunds, tx.refunds),
    });
  };
  for (const tx of local.transactions || []) applyTx(tx);
  for (const tx of remote.transactions || []) applyTx(tx);
  const transactions = sortTransactions(Array.from(txMap.values()));

  const wishlistItems = mergeArrayByKey(local.wishlistItems, remote.wishlistItems, 'id', deletedMap);
  const subscriptions = mergeArrayByKey(local.subscriptions, remote.subscriptions, 'id', deletedMap);
  const parentAskItems = mergeArrayByKey(local.parentAskItems, remote.parentAskItems, 'id', deletedMap);
  const savedPayees = mergeArrayByKey(local.savedPayees, remote.savedPayees, 'id', deletedMap);
  const stores = mergeArrayByKey(local.stores, remote.stores, 'id', deletedMap);
  const rolloverHistory = mergeArrayByKey(local.rolloverHistory, remote.rolloverHistory, 'month', null);

  // Scalar settings prefer newer top-level updatedAt
  const primary = tsOf(remote.updatedAt) > tsOf(local.updatedAt) ? remote : local;

  return {
    version: 12,
    allowance: primary.allowance,
    theme: primary.theme,
    // Keep privacyMode & scan-pay preferences strictly device-local
    privacyMode: Boolean(local.privacyMode),
    preferredPayApp: ['gpay', 'phonepe', 'paytm'].includes(local.preferredPayApp) ? local.preferredPayApp : 'gpay',
    autoLaunchPayOnScan: typeof local.autoLaunchPayOnScan === 'boolean' ? local.autoLaunchPayOnScan : true,
    campusId: normalizeCampusId(primary.campusId || DEFAULT_CAMPUS_ID),
    activeMonth: primary.activeMonth,
    isSampleData: Boolean(local.isSampleData && remote.isSampleData),
    parentsCoverProtein: Boolean(primary.parentsCoverProtein),
    updatedAt: nowISO(),
    deletedIds,
    investingChecklist: { ...(primary.investingChecklist || emptyInvestingChecklist()) },
    transactions,
    ringFence: JSON.parse(JSON.stringify(primary.ringFence || {})),
    wishlistPool: primary.wishlistPool,
    wishlistItems,
    bufferBalance: primary.bufferBalance,
    bufferTarget: primary.bufferTarget,
    sipBalance: primary.sipBalance,
    sipMonthlyTarget: primary.sipMonthlyTarget,
    yuluWallet: { ...(primary.yuluWallet || { balance: 0, lastTopUp: null, ridesLogged: 0 }) },
    subscriptions,
    parentAskItems,
    savedPayees,
    stores,
    // Keep pendingPayment local-safe (never overwrite local waiting confirmation!)
    pendingPayment: local.pendingPayment || remote.pendingPayment || null,
    rolloverHistory,
  };
}

export function validateAndNormalizeState(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid backup file: expected a JSON object.');
  }

  let allowance = 20000;
  if (parsed.allowance !== undefined) {
    const n = Number(parsed.allowance);
    if (!Number.isFinite(n) || n <= 0) {
      throw new Error('Invalid backup file: "allowance" must be a positive number.');
    }
    allowance = Math.round(n);
  }

  const theme = ['auto', 'light', 'dark'].includes(parsed.theme) ? parsed.theme : 'auto';
  const activeMonth =
    typeof parsed.activeMonth === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(parsed.activeMonth)
      ? parsed.activeMonth
      : todayISO().slice(0, 7);

  if (parsed.transactions !== undefined && !Array.isArray(parsed.transactions)) {
    throw new Error('Invalid backup file: "transactions" must be an array.');
  }

  const fallbackStamp = typeof parsed.updatedAt === 'string' && tsOf(parsed.updatedAt) > 0 ? parsed.updatedAt : nowISO();

  const transactions = (parsed.transactions || []).map((tx, idx) => {
    if (!tx || typeof tx !== 'object' || Array.isArray(tx)) {
      throw new Error(`Invalid backup file: transaction at index ${idx} is not an object.`);
    }
    const amount = Math.round(Number(tx.amount));
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error(`Invalid backup file: transaction at index ${idx} has invalid amount.`);
    }
    const bucketId = tx.bucketId;
    if (!BUCKET_MAP[bucketId]) {
      throw new Error(`Invalid backup file: transaction at index ${idx} has unknown bucket "${bucketId}".`);
    }
    const date = typeof tx.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(tx.date) ? tx.date : `${activeMonth}-01`;
    const upiRef = typeof tx.upiRef === 'string' && tx.upiRef.trim() ? tx.upiRef.trim() : null;
    const source = TX_SOURCES.includes(tx.source) ? tx.source : 'manual';
    const createdAt = Number.isFinite(Number(tx.createdAt)) ? Number(tx.createdAt) : Date.now() - idx;
    const txUpdatedAt =
      typeof tx.updatedAt === 'string' && tsOf(tx.updatedAt) > 0
        ? tx.updatedAt
        : new Date(createdAt).toISOString();
    const out = {
      id: typeof tx.id === 'string' && tx.id.trim() ? tx.id.trim() : makeId('imp'),
      date,
      amount,
      bucketId,
      note: typeof tx.note === 'string' && tx.note.trim() ? tx.note.trim() : BUCKET_MAP[bucketId].shortName,
      tags: normalizeTagsList(tx.tags),
      upiRef,
      source,
      unsorted: Boolean(tx.unsorted),
      refunds: normalizeRefundsList(tx.refunds),
      createdAt,
      updatedAt: txUpdatedAt,
    };
    if (typeof tx.time === 'string' && tx.time.trim()) {
      out.time = tx.time.trim();
    }
    return out;
  });

  const ringFence = {};
  if (parsed.ringFence && typeof parsed.ringFence === 'object' && !Array.isArray(parsed.ringFence)) {
    for (const [mk, val] of Object.entries(parsed.ringFence)) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mk) || !val || typeof val !== 'object') continue;
      ringFence[mk] = {
        protein: Boolean(val.protein),
        wishlist: Boolean(val.wishlist),
        buffer: Boolean(val.buffer),
        credited: {
          wishlist: Math.max(0, Math.round(Number(val.credited?.wishlist) || 0)),
          buffer: Math.max(0, Math.round(Number(val.credited?.buffer) || 0)),
        },
      };
    }
  }

  const wishlistItems = Array.isArray(parsed.wishlistItems)
    ? parsed.wishlistItems
        .filter((it) => it && typeof it === 'object' && typeof it.name === 'string' && it.name.trim())
        .map((it) => ({
          id: typeof it.id === 'string' && it.id.trim() ? it.id.trim() : makeId('wl'),
          name: it.name.trim(),
          target: Math.max(0, Math.round(Number(it.target) || 0)),
          allocated: Math.max(0, Math.round(Number(it.allocated) || 0)),
          bought: Boolean(it.bought),
          updatedAt: typeof it.updatedAt === 'string' && tsOf(it.updatedAt) > 0 ? it.updatedAt : fallbackStamp,
        }))
    : [];

  const yuluRaw = parsed.yuluWallet && typeof parsed.yuluWallet === 'object' ? parsed.yuluWallet : {};
  const yuluWallet = {
    balance: Math.max(0, Math.round(Number(yuluRaw.balance) || 0)),
    lastTopUp:
      typeof yuluRaw.lastTopUp === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(yuluRaw.lastTopUp)
        ? yuluRaw.lastTopUp
        : null,
    ridesLogged: Math.max(0, Math.round(Number(yuluRaw.ridesLogged) || 0)),
  };

  const subscriptions = Array.isArray(parsed.subscriptions)
    ? parsed.subscriptions
        .filter((s) => s && typeof s === 'object' && typeof s.name === 'string' && s.name.trim())
        .map((s) => ({
          id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : makeId('sub'),
          name: s.name.trim(),
          amount: Math.max(0, Math.round(Number(s.amount) || 0)),
          billingDay: Math.max(1, Math.min(31, Math.round(Number(s.billingDay) || 1))),
          active: s.active !== undefined ? Boolean(s.active) : true,
          lastLoggedMonth:
            typeof s.lastLoggedMonth === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s.lastLoggedMonth)
              ? s.lastLoggedMonth
              : null,
          updatedAt: typeof s.updatedAt === 'string' && tsOf(s.updatedAt) > 0 ? s.updatedAt : fallbackStamp,
        }))
    : [];

  const parentAskItems = Array.isArray(parsed.parentAskItems)
    ? parsed.parentAskItems
        .filter((it) => it && typeof it === 'object' && typeof it.name === 'string' && it.name.trim())
        .map((it) => ({
          id: typeof it.id === 'string' && it.id.trim() ? it.id.trim() : makeId('pa'),
          name: it.name.trim(),
          category: PARENT_CATEGORIES.includes(it.category) ? it.category : 'Essentials',
          estCost: Math.max(0, Math.round(Number(it.estCost) || 0)),
          status: PARENT_STATUS_ORDER.includes(it.status) ? it.status : 'to-ask',
          note: typeof it.note === 'string' ? it.note.trim() : '',
          updatedAt: typeof it.updatedAt === 'string' && tsOf(it.updatedAt) > 0 ? it.updatedAt : fallbackStamp,
        }))
    : [];

  const rolloverHistory = Array.isArray(parsed.rolloverHistory)
    ? parsed.rolloverHistory
        .filter((r) => r && typeof r === 'object' && typeof r.month === 'string')
        .map((r) => ({
          month: r.month,
          amount: Math.max(0, Math.round(Number(r.amount) || 0)),
          breakdown: r.breakdown && typeof r.breakdown === 'object' ? { ...r.breakdown } : {},
          date: typeof r.date === 'string' ? r.date : todayISO(),
          updatedAt: typeof r.updatedAt === 'string' && tsOf(r.updatedAt) > 0 ? r.updatedAt : fallbackStamp,
        }))
    : [];

  const invRaw = parsed.investingChecklist && typeof parsed.investingChecklist === 'object' ? parsed.investingChecklist : {};
  const investingChecklist = {
    cushion: Boolean(invRaw.cushion),
    learnBasics: Boolean(invRaw.learnBasics),
    directSip: Boolean(invRaw.directSip),
  };

  const savedPayees = Array.isArray(parsed.savedPayees)
    ? parsed.savedPayees
        .filter((p) => p && typeof p === 'object' && (typeof p.name === 'string' && p.name.trim()))
        .map((p) => {
          const name = p.name.trim();
          return {
            id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : makeId('payee'),
            name,
            pa: typeof p.pa === 'string' ? p.pa.trim() : '',
            pn: typeof p.pn === 'string' && p.pn.trim() ? p.pn.trim() : name,
            bucketId: BUCKET_MAP[p.bucketId] ? p.bucketId : 'campus',
            tags: normalizeTagsList(p.tags),
            rawParams: sanitizeRawParams(p.rawParams),
            rawQr: typeof p.rawQr === 'string' && /^upi:\/\/pay\?/i.test(p.rawQr.trim()) ? p.rawQr.trim() : '',
            smsAliases: normalizeSmsAliases(p.smsAliases),
            scannedAt: typeof p.scannedAt === 'string' && p.scannedAt.trim() ? p.scannedAt.trim() : null,
            updatedAt: typeof p.updatedAt === 'string' && tsOf(p.updatedAt) > 0 ? p.updatedAt : fallbackStamp,
          };
        })
    : [];

  const campusId = normalizeCampusId(parsed.campusId || DEFAULT_CAMPUS_ID);
  let stores;
  if (Array.isArray(parsed.stores)) {
    stores = parsed.stores
      .map((s) => normalizeStoreEntry(s, campusId, fallbackStamp))
      .filter(Boolean);
  } else {
    const migratedFromPayees = savedPayees
      .filter((p) => (p.pa && p.pa.trim()) || (p.rawQr && p.rawQr.trim()))
      .map((p) =>
        normalizeStoreEntry(
          {
            id: p.id,
            name: p.name,
            category: p.bucketId,
            campusId,
            upiUriRaw: p.rawQr || '',
            payeeName: p.pn || p.name,
            vpa: p.pa || '',
            tags: p.tags,
            smsAliases: p.smsAliases,
            rawParams: p.rawParams,
            lastUsedAt: p.scannedAt || null,
            tapCount: 0,
            updatedAt: p.updatedAt,
          },
          campusId,
          fallbackStamp
        )
      )
      .filter(Boolean);
    if (migratedFromPayees.length) {
      stores = migratedFromPayees;
    } else if (parsed.isSampleData) {
      stores = buildPresetStores(campusId, fallbackStamp);
    } else {
      stores = [];
    }
  }

  let pendingPayment = null;
  if (parsed.pendingPayment && typeof parsed.pendingPayment === 'object' && !Array.isArray(parsed.pendingPayment)) {
    const pp = parsed.pendingPayment;
    const amt = Math.max(0, Math.round(Number(pp.amount) || 0));
    const storeId = typeof pp.storeId === 'string' && pp.storeId.trim() ? pp.storeId.trim() : null;
    const rawName = String(pp.storeName || pp.payeeName || pp.name || '').trim();
    const status = normalizePendingStatus(pp.status);
    if (amt > 0 || storeId || rawName) {
      const rawBucket = pp.category || pp.bucketId;
      const bucketId = BUCKET_MAP[rawBucket] ? rawBucket : 'campus';
      const storeName = rawName || BUCKET_MAP[bucketId].shortName;
      pendingPayment = {
        id: typeof pp.id === 'string' && pp.id.trim() ? pp.id.trim() : makeId('pend'),
        storeId,
        storeName,
        category: bucketId,
        amount: amt,
        payeeName: storeName,
        pa: typeof (pp.pa ?? pp.vpa) === 'string' ? String(pp.pa ?? pp.vpa).trim() : '',
        bucketId,
        note: String(pp.note || storeName).trim(),
        tags: normalizeTagsList(pp.tags),
        app: normalizePayAppName(pp.app),
        status,
        createdAt: Number.isFinite(Number(pp.createdAt)) ? Number(pp.createdAt) : Date.now(),
        ttlMs: Number.isFinite(Number(pp.ttlMs)) && Number(pp.ttlMs) > 0 ? Number(pp.ttlMs) : PENDING_PAYMENT_TTL_MS,
      };
    }
  }

  const preferredPayApp = ['gpay', 'phonepe', 'paytm'].includes(parsed.preferredPayApp)
    ? parsed.preferredPayApp
    : 'gpay';
  const autoLaunchPayOnScan =
    typeof parsed.autoLaunchPayOnScan === 'boolean' ? parsed.autoLaunchPayOnScan : true;

  return {
    version: 12,
    allowance,
    theme,
    privacyMode: Boolean(parsed.privacyMode),
    preferredPayApp,
    autoLaunchPayOnScan,
    campusId,
    activeMonth,
    isSampleData: Boolean(parsed.isSampleData),
    parentsCoverProtein: Boolean(parsed.parentsCoverProtein),
    updatedAt: fallbackStamp,
    deletedIds: capDeletedIds(parsed.deletedIds),
    investingChecklist,
    transactions: sortTransactions(transactions),
    ringFence,
    wishlistPool: Math.max(0, Math.round(Number(parsed.wishlistPool) || 0)),
    wishlistItems,
    bufferBalance: Math.max(0, Math.round(Number(parsed.bufferBalance) || 0)),
    bufferTarget: Math.max(0, Math.round(Number(parsed.bufferTarget) || 10000)),
    sipBalance: Math.max(0, Math.round(Number(parsed.sipBalance) || 0)),
    sipMonthlyTarget: Math.max(0, Math.round(Number(parsed.sipMonthlyTarget) || 1000)),
    yuluWallet,
    subscriptions,
    parentAskItems,
    savedPayees,
    stores,
    pendingPayment,
    rolloverHistory,
  };
}
