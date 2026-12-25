/**
 * Money OS — IITD Edition (v11)
 * Zero-SMS iPhone Lock Screen & Home Screen Widget Kit.
 *
 * Pure module (zero DOM, zero external dependencies).
 * Generates clean ?add= / ?focus=pad / ?scan=1 deep links and a standalone
 * Scriptable JS widget styled in Warm Paper Light / Braun Obsidian Dark.
 */

export const DEFAULT_APP_BASE_URL = 'https://mohnishbansaliitd-projects.github.io/money-os/';

export const WIDGET_PRESETS = [
  {
    id: 'nescafe',
    label: 'Nescafe',
    sub: 'Coffee',
    amount: 20,
    bucketId: 'campus',
    note: 'Nescafe Coffee',
    tags: ['nescafe', 'campus'],
  },
  {
    id: 'nightmess',
    label: 'Night Mess',
    sub: 'Roll / Snack',
    amount: 50,
    bucketId: 'campus',
    note: 'Night Mess',
    tags: ['night-mess', 'campus'],
  },
  {
    id: 'sda',
    label: 'SDA',
    sub: 'Momos',
    amount: 70,
    bucketId: 'sda',
    note: 'SDA Momos',
    tags: ['sda', 'momos', 'food'],
  },
  {
    id: 'auto',
    label: 'Auto',
    sub: 'Campus',
    amount: 15,
    bucketId: 'commute',
    note: 'Auto',
    tags: ['auto', 'commute'],
  },
];

export const WIDGET_MENU_BUCKETS = [
  {
    id: 'nightmess',
    label: 'Night Mess',
    bucketId: 'campus',
    note: 'Night Mess',
    tags: ['night-mess', 'campus'],
    unsorted: false,
  },
  {
    id: 'nescafe',
    label: 'Nescafe',
    bucketId: 'campus',
    note: 'Nescafe',
    tags: ['nescafe', 'campus'],
    unsorted: false,
  },
  {
    id: 'sda',
    label: 'SDA / Food',
    bucketId: 'sda',
    note: 'SDA Food',
    tags: ['sda', 'food'],
    unsorted: false,
  },
  {
    id: 'commute',
    label: 'Auto / Yulu',
    bucketId: 'commute',
    note: 'Auto / Yulu',
    tags: ['commute'],
    unsorted: false,
  },
  {
    id: 'parties',
    label: 'Delivery / Party',
    bucketId: 'parties',
    note: 'Party / Outing',
    tags: ['party'],
    unsorted: false,
  },
  {
    id: 'essentials',
    label: 'Essentials',
    bucketId: 'essentials',
    note: 'Essentials',
    tags: ['essentials'],
    unsorted: false,
  },
  {
    id: 'unsorted',
    label: 'Dump Unsorted',
    bucketId: 'campus',
    note: 'Quick Dump',
    tags: ['unsorted'],
    unsorted: true,
  },
];

const VALID_PAY_APPS = new Set(['gpay', 'phonepe', 'paytm']);
const VALID_SECTIONS = new Set(['nightmess', 'nescafe', 'sda', 'commute', 'parties', 'essentials', 'subs']);

export function normalizeBaseUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return DEFAULT_APP_BASE_URL;
  return raw.split('?')[0].split('#')[0] || DEFAULT_APP_BASE_URL;
}

export function buildQuickAddUrl(
  baseUrl,
  { amount, bucketId = 'campus', note = '', tags = [], auto = true, unsorted = false } = {}
) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const parts = [];

  if (typeof amount === 'string' && /\[[^\]]+\]/.test(amount.trim())) {
    parts.push(`add=${amount.trim()}`);
  } else {
    const num = Math.round(Number(amount));
    if (Number.isFinite(num) && num > 0) {
      parts.push(`add=${num}`);
    } else {
      parts.push('add=[Provided Input]');
    }
  }

  const cleanBucket = String(bucketId || 'campus').trim().toLowerCase() || 'campus';
  parts.push(`bucket=${encodeURIComponent(cleanBucket)}`);

  const cleanNote = String(note || '').trim();
  if (cleanNote) {
    parts.push(`note=${encodeURIComponent(cleanNote).replace(/%20/g, '+')}`);
  }

  const cleanTags = (Array.isArray(tags) ? tags : String(tags || '').split(','))
    .map((t) => String(t || '').trim().toLowerCase().replace(/^#+/, ''))
    .filter(Boolean);
  if (cleanTags.length) {
    parts.push(`tags=${encodeURIComponent(cleanTags.join(',')).replace(/%2C/gi, ',')}`);
  }

  if (unsorted) parts.push('unsorted=1');
  parts.push(`auto=${auto ? '1' : '0'}`);

  return `${cleanBase}?${parts.join('&')}`;
}

export function buildFocusPadUrl(baseUrl, { section = '', unsorted = false } = {}) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const parts = ['focus=pad'];
  const sec = String(section || '').trim().toLowerCase();
  if (sec && VALID_SECTIONS.has(sec)) {
    parts.push(`section=${encodeURIComponent(sec)}`);
  }
  if (unsorted) parts.push('unsorted=1');
  return `${cleanBase}?${parts.join('&')}`;
}

export function buildScanPayUrl(baseUrl, { app = '' } = {}) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const parts = ['scan=1'];
  const cleanApp = String(app || '').trim().toLowerCase();
  if (cleanApp && VALID_PAY_APPS.has(cleanApp)) {
    parts.push(`app=${encodeURIComponent(cleanApp)}`);
  }
  return `${cleanBase}?${parts.join('&')}`;
}

export function generateScriptableWidgetCode({
  baseUrl = DEFAULT_APP_BASE_URL,
  theme = 'auto',
  repo = 'mohnishbansaliitd-projects/money-os-data',
  file = 'money-os-data.json',
  presets = WIDGET_PRESETS,
} = {}) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const cleanTheme = theme === 'dark' || theme === 'light' ? theme : 'auto';
  const cleanRepo = String(repo || 'mohnishbansaliitd-projects/money-os-data').trim();
  const cleanFile = String(file || 'money-os-data.json').trim();
  const focusPadUrl = buildFocusPadUrl(cleanBase);

  const tiles = (Array.isArray(presets) ? presets : WIDGET_PRESETS).slice(0, 3).map((p) => ({
    label: p.label,
    sub: p.sub || '',
    amount: p.amount,
    url: buildQuickAddUrl(cleanBase, {
      amount: p.amount,
      bucketId: p.bucketId,
      note: p.note,
      tags: p.tags,
      auto: true,
    }),
  }));

  return `// Money OS — IITD Edition (v11)
// Zero-SMS Lock Screen & Home Screen Widget for Scriptable (iOS)
// Zero SMS access · Zero OTPs · Zero backend · Works offline immediately.

const BASE_URL = ${JSON.stringify(cleanBase)};
const FOCUS_PAD_URL = ${JSON.stringify(focusPadUrl)};
const THEME_MODE = ${JSON.stringify(cleanTheme)}; // "auto" | "dark" | "light"

// OPTIONAL: Paste a fine-grained single-repo READ-ONLY token for your private
// money-os-data repo ONLY if you want live "SAFE TODAY" synced here.
// Leave empty ("") for Zero-Token Offline Quick-Log Launcher Mode.
const GITHUB_TOKEN = "";
const REPO = ${JSON.stringify(cleanRepo)};
const FILE_PATH = ${JSON.stringify(cleanFile)};

const QUICK_TILES = ${JSON.stringify(tiles, null, 2)};

const PALETTES = {
  light: {
    bg: "#FAF9F6",
    card: "#FFFFFF",
    tile: "#F3F1EB",
    border: "#E5E3DC",
    ink: "#141413",
    muted: "#6B6A66",
    sage: "#2F5D50",
    amber: "#A8762E",
    terracotta: "#B54B3B",
  },
  dark: {
    bg: "#0B0B0C",
    card: "#141416",
    tile: "#1C1C1F",
    border: "#26262A",
    ink: "#F3F2EE",
    muted: "#9A9994",
    sage: "#4E9A84",
    amber: "#C48C3B",
    terracotta: "#D16B5A",
  },
};

function pickPalette() {
  if (THEME_MODE === "dark") return PALETTES.dark;
  if (THEME_MODE === "light") return PALETTES.light;
  return Device.isUsingDarkAppearance() ? PALETTES.dark : PALETTES.light;
}

function fmtINR(val) {
  const n = Math.round(Number(val) || 0);
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  return sign + "₹" + abs.toLocaleString("en-IN");
}

function getDailyCaps(allowance, parentsCoverProtein) {
  const safeAllow = Math.max(500, Math.round(Number(allowance) || 15000));
  const use15 = safeAllow === 15000;
  const use20 = safeAllow === 20000;
  const rows = [
    ["campus", 1500, 2000, 0.10],
    ["sda", 1200, 1600, 0.08],
    ["commute", 700, 700, 0.035],
    ["essentials", 600, 600, 0.03],
    ["subscriptions", 400, 500, 0.025],
    ["books", 400, 400, 0.02],
  ];
  const caps = {};
  for (const [id, t15, t20, ratio] of rows) {
    caps[id] = use15 ? t15 : use20 ? t20 : Math.round((safeAllow * ratio) / 10) * 10;
  }
  return caps;
}

function computeSnapshot(data) {
  if (!data || typeof data !== "object") return null;
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const monthKey = y + "-" + String(m).padStart(2, "0");
  const daysInMonth = new Date(y, m, 0).getDate();
  const daysLeft = Math.max(1, daysInMonth - d + 1);

  const caps = getDailyCaps(data.allowance || 15000, Boolean(data.parentsCoverProtein));
  const routineIds = new Set(["campus", "sda", "commute", "essentials", "subscriptions", "books"]);
  const capTotal = Object.values(caps).reduce((a, b) => a + b, 0);

  const txs = Array.isArray(data.transactions) ? data.transactions : [];
  let spent = 0;
  for (const tx of txs) {
    if (!tx || typeof tx.date !== "string" || !tx.date.startsWith(monthKey)) continue;
    if (!routineIds.has(tx.bucketId)) continue;
    const refunded = Array.isArray(tx.refunds)
      ? tx.refunds.reduce((s, r) => s + (Math.round(Number(r && r.amount)) || 0), 0)
      : 0;
    const net = Math.max(0, (Math.round(Number(tx.amount)) || 0) - refunded);
    spent += net;
  }

  const remaining = capTotal - spent;
  const safeToday = Math.round(remaining / daysLeft);
  const pct = capTotal > 0 ? spent / capTotal : 0;
  const status = safeToday < 0 || pct >= 0.95 ? "terracotta" : pct >= 0.75 ? "amber" : "sage";

  return { safeToday, daysLeft, status, spent, capTotal };
}

function cachePath() {
  const fm = FileManager.local();
  return fm.joinPath(fm.documentsDirectory(), "money_os_widget_cache.json");
}

async function loadLiveSnapshot() {
  const fm = FileManager.local();
  const path = cachePath();

  if (GITHUB_TOKEN && GITHUB_TOKEN.trim().length > 8) {
    try {
      const req = new Request("https://api.github.com/repos/" + REPO + "/contents/" + FILE_PATH);
      req.headers = {
        Authorization: "Bearer " + GITHUB_TOKEN.trim(),
        Accept: "application/vnd.github+json",
        "User-Agent": "MoneyOS-Scriptable-Widget/11",
      };
      req.timeoutInterval = 8;
      const res = await req.loadJSON();
      if (res && res.content) {
        const clean = String(res.content).replace(/\\s+/g, "");
        const decoded = Data.fromBase64String(clean).toRawString();
        const parsed = JSON.parse(decoded);
        fm.writeString(path, decoded);
        return computeSnapshot(parsed);
      }
    } catch (err) {
      // Fall back to last cached local snapshot if offline
    }
  }

  if (fm.fileExists(path)) {
    try {
      const cached = JSON.parse(fm.readString(path));
      return computeSnapshot(cached);
    } catch (err) {}
  }
  return null;
}

function statusColor(pal, status) {
  if (status === "terracotta") return new Color(pal.terracotta);
  if (status === "amber") return new Color(pal.amber);
  return new Color(pal.sage);
}

function buildAccessoryCircular(snap) {
  const w = new ListWidget();
  w.url = FOCUS_PAD_URL;
  w.setPadding(2, 2, 2, 2);

  const label = w.addText(snap ? "SAFE" : "LOG");
  label.font = Font.semiboldSystemFont(9);
  label.textOpacity = 0.72;
  label.centerAlignText();

  w.addSpacer(1);

  const val = w.addText(snap ? fmtINR(snap.safeToday) : "₹");
  val.font = snap ? Font.boldMonospacedSystemFont(13) : Font.boldSystemFont(20);
  val.minimumScaleFactor = 0.6;
  val.lineLimit = 1;
  val.centerAlignText();
  return w;
}

function buildAccessoryRectangular(snap) {
  const w = new ListWidget();
  w.url = FOCUS_PAD_URL;
  w.setPadding(2, 0, 2, 0);

  const top = w.addText(snap ? "MONEY OS · SAFE TODAY" : "MONEY OS · QUICK LOG");
  top.font = Font.semiboldSystemFont(9);
  top.textOpacity = 0.72;
  top.lineLimit = 1;

  w.addSpacer(2);

  const mid = w.addText(snap ? fmtINR(snap.safeToday) : "Tap to log ₹");
  mid.font = Font.boldRoundedSystemFont(19);
  mid.minimumScaleFactor = 0.7;
  mid.lineLimit = 1;

  w.addSpacer(1);

  const bot = w.addText(snap ? snap.daysLeft + "d left · Tap to log" : "Zero-SMS · Offline");
  bot.font = Font.mediumSystemFont(10);
  bot.textOpacity = 0.7;
  bot.lineLimit = 1;
  return w;
}

function buildSmall(pal, snap) {
  const w = new ListWidget();
  w.backgroundColor = new Color(pal.bg);
  w.url = FOCUS_PAD_URL;
  w.setPadding(14, 14, 13, 14);

  const head = w.addStack();
  head.centerAlignContent();
  const title = head.addText(snap ? "SAFE TODAY" : "QUICK LOG");
  title.font = Font.semiboldSystemFont(10);
  title.textColor = new Color(pal.muted);
  head.addSpacer();

  const dot = head.addStack();
  dot.size = new Size(7, 7);
  dot.cornerRadius = 4;
  dot.backgroundColor = statusColor(pal, snap ? snap.status : "sage");

  w.addSpacer();

  const big = w.addText(snap ? fmtINR(snap.safeToday) : "₹ Pad");
  big.font = Font.boldRoundedSystemFont(snap ? 30 : 26);
  big.textColor = new Color(pal.ink);
  big.minimumScaleFactor = 0.65;
  big.lineLimit = 1;

  w.addSpacer(3);

  const sub = w.addText(snap ? snap.daysLeft + " days left" : "Zero-SMS · Offline");
  sub.font = Font.mediumSystemFont(11);
  sub.textColor = new Color(pal.muted);

  w.addSpacer();

  const line = w.addStack();
  line.backgroundColor = new Color(pal.border);
  line.size = new Size(126, 1);
  w.addSpacer(7);

  const foot = w.addText("Tap to log →");
  foot.font = Font.semiboldSystemFont(11);
  foot.textColor = new Color(pal.ink);
  return w;
}

function addTile(row, pal, label, sub, url, accent) {
  const tile = row.addStack();
  tile.layoutVertically();
  tile.url = url;
  tile.backgroundColor = new Color(accent ? pal.ink : pal.tile);
  tile.borderColor = new Color(accent ? pal.ink : pal.border);
  tile.borderWidth = 1;
  tile.cornerRadius = 12;
  tile.setPadding(8, 10, 8, 10);
  tile.size = new Size(0, 56);

  const t1 = tile.addText(label);
  t1.font = Font.semiboldSystemFont(11);
  t1.textColor = new Color(accent ? pal.bg : pal.ink);
  t1.lineLimit = 1;

  tile.addSpacer(2);

  const t2 = tile.addText(sub);
  t2.font = Font.boldMonospacedSystemFont(12);
  t2.textColor = new Color(accent ? pal.bg : pal.muted);
  t2.lineLimit = 1;
}

function buildMedium(pal, snap) {
  const w = new ListWidget();
  w.backgroundColor = new Color(pal.bg);
  w.setPadding(12, 14, 12, 12);

  const outer = w.addStack();
  outer.layoutHorizontally();
  outer.centerAlignContent();

  // Left hero column -> opens Today keypad
  const left = outer.addStack();
  left.layoutVertically();
  left.url = FOCUS_PAD_URL;
  left.size = new Size(128, 120);

  const head = left.addStack();
  head.centerAlignContent();
  const eye = head.addText(snap ? "SAFE TODAY" : "MONEY OS");
  eye.font = Font.semiboldSystemFont(9.5);
  eye.textColor = new Color(pal.muted);
  head.addSpacer(6);
  const dot = head.addStack();
  dot.size = new Size(7, 7);
  dot.cornerRadius = 4;
  dot.backgroundColor = statusColor(pal, snap ? snap.status : "sage");

  left.addSpacer();

  const hero = left.addText(snap ? fmtINR(snap.safeToday) : "Quick Log");
  hero.font = Font.boldRoundedSystemFont(snap ? 28 : 22);
  hero.textColor = new Color(pal.ink);
  hero.minimumScaleFactor = 0.6;
  hero.lineLimit = 1;

  left.addSpacer(3);

  const meta = left.addText(snap ? snap.daysLeft + "d left · Zero-SMS" : "Zero-SMS · Offline");
  meta.font = Font.mediumSystemFont(10.5);
  meta.textColor = new Color(pal.muted);
  meta.lineLimit = 1;

  left.addSpacer();

  const hint = left.addText("Open keypad →");
  hint.font = Font.semiboldSystemFont(10.5);
  hint.textColor = statusColor(pal, snap ? snap.status : "sage");

  outer.addSpacer(10);

  // Right 2x2 quick-log tile grid
  const right = outer.addStack();
  right.layoutVertically();
  right.spacing = 7;

  const r1 = right.addStack();
  r1.layoutHorizontally();
  r1.spacing = 7;
  if (QUICK_TILES[0]) {
    addTile(r1, pal, QUICK_TILES[0].label, fmtINR(QUICK_TILES[0].amount), QUICK_TILES[0].url, false);
  }
  if (QUICK_TILES[1]) {
    addTile(r1, pal, QUICK_TILES[1].label, fmtINR(QUICK_TILES[1].amount), QUICK_TILES[1].url, false);
  }

  const r2 = right.addStack();
  r2.layoutHorizontally();
  r2.spacing = 7;
  if (QUICK_TILES[2]) {
    addTile(r2, pal, QUICK_TILES[2].label, fmtINR(QUICK_TILES[2].amount), QUICK_TILES[2].url, false);
  }
  addTile(r2, pal, "+ Custom", "₹ Pad", FOCUS_PAD_URL, true);

  return w;
}

const snap = await loadLiveSnapshot();
const pal = pickPalette();
const fam = config.widgetFamily || "medium";

let widget;
if (fam === "accessoryCircular") {
  widget = buildAccessoryCircular(snap);
} else if (fam === "accessoryRectangular") {
  widget = buildAccessoryRectangular(snap);
} else if (fam === "small") {
  widget = buildSmall(pal, snap);
} else {
  widget = buildMedium(pal, snap);
}

Script.setWidget(widget);
if (!config.runsInWidget) {
  await widget.presentMedium();
}
Script.complete();
`;
}
