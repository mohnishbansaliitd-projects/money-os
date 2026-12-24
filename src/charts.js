/**
 * Money OS — IITD Edition
 * Pure inline SVG charts (zero external dependencies, Swiss editorial palette).
 */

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

function fmtShortINR(value) {
  const n = Math.round(Number(value) || 0);
  if (n >= 10000) {
    const k = n / 1000;
    return `₹${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  if (n >= 1000) {
    const k = n / 1000;
    return `₹${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `₹${n}`;
}

function fmtINR(value) {
  const n = Math.round(Number(value) || 0);
  return `₹${n.toLocaleString('en-IN')}`;
}

// Restrained Swiss editorial palette (10 buckets, matches light/dark CSS tokens)
const BAR_PALETTE = [
  'var(--sage, #2F5D50)',       // protein
  'var(--ink, #141413)',        // wishlist
  '#4E7A6D',                    // buffer
  'var(--amber, #A8762E)',      // campus (Nescafe & Mess)
  '#C4845A',                    // sda
  'var(--terracotta, #B5543A)', // parties
  '#6D7A83',                    // commute (Auto & Yulu)
  '#8D7C6B',                    // essentials
  '#7A7086',                    // subscriptions (muted plum-slate)
  '#A9A29A',                    // books
];

/**
 * Stacked horizontal editorial bar showing share of spending across buckets.
 * @param {Array<{id:string, name?:string, shortName?:string, label?:string, spent:number, cap?:number, color?:string}>} bucketStats
 * @returns {string} HTML string
 */
export function renderStackedCategoryBar(bucketStats = []) {
  const active = bucketStats.filter((b) => (Number(b.spent) || 0) > 0);
  const total = active.reduce((sum, b) => sum + (Number(b.spent) || 0), 0);

  if (total <= 0) {
    return `<div class="stacked-bar" role="img" aria-label="No spending recorded yet"></div>`;
  }

  const segments = active.map((b, i) => {
    const spent = Number(b.spent) || 0;
    const pct = Math.max(1.2, (spent / total) * 100);
    const color = b.color || BAR_PALETTE[i % BAR_PALETTE.length];
    const label = b.shortName || b.label || b.name || b.id;
    return `<span class="stacked-seg" data-bucket="${esc(b.id)}" style="width:${pct.toFixed(2)}%;background:${esc(color)};" title="${esc(label)}: ${esc(fmtINR(spent))} (${Math.round((spent / total) * 100)}%)"></span>`;
  }).join('');

  return `<div class="stacked-bar" role="img" aria-label="Spending breakdown totaling ${esc(fmtINR(total))}">${segments}</div>`;
}

/**
 * Dribbble #10 inspired flat monochrome 7-day vertical bar chart.
 * Active/today bar renders in solid ink; others in muted stone; dotted safe-pace guide line.
 * Clickable bars expose data-chart-day="<index>" and data-iso="<dateISO>".
 *
 * @param {Array<{label?:string, dayLabel?:string, iso?:string, date?:string, spent?:number, amount?:number, isToday?:boolean}>} dailyBars
 * @param {number} dailySafeGuide
 * @param {number} [activeIndex=-1]
 * @returns {string} Inline SVG string
 */
export function renderDailySpendChart(dailyBars = [], dailySafeGuide = 0, activeIndex = -1) {
  const width = 320;
  const height = 168;
  const padTop = 26;
  const padBottom = 30;
  const padLeft = 10;
  const padRight = 10;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const baselineY = padTop + plotH;

  const items = dailyBars.slice(-7);
  const count = Math.max(1, items.length);
  const maxVal = Math.max(
    Number(dailySafeGuide) || 0,
    ...items.map((d) => Number(d.spent ?? d.amount ?? 0)),
    100
  ) * 1.18;

  const guide = Number(dailySafeGuide) || 0;
  const guideY = guide > 0 ? baselineY - (guide / maxVal) * plotH : -1;

  let selectedIdx = activeIndex;
  if (selectedIdx < 0 || selectedIdx >= items.length) {
    const todayIdx = items.findIndex((d) => d.isToday);
    selectedIdx = todayIdx >= 0 ? todayIdx : items.length - 1;
  }

  const slotW = plotW / count;
  const barW = Math.min(28, slotW * 0.54);

  const guideSvg = guideY >= padTop - 4 && guideY <= baselineY
    ? `
      <line x1="${padLeft}" y1="${guideY.toFixed(1)}" x2="${width - padRight}" y2="${guideY.toFixed(1)}"
        stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3" opacity="0.65" />
      <text x="${width - padRight}" y="${Math.max(11, guideY - 5).toFixed(1)}" text-anchor="end"
        font-size="10" font-weight="500" fill="var(--muted)">Pace ${esc(fmtShortINR(guide))}</text>
    `
    : '';

  const barsSvg = items.map((d, idx) => {
    const val = Math.max(0, Number(d.spent ?? d.amount ?? 0));
    const barH = val > 0 ? Math.max(6, (val / maxVal) * plotH) : 3;
    const x = padLeft + idx * slotW + (slotW - barW) / 2;
    const y = baselineY - barH;
    const isActive = idx === selectedIdx;
    const isOver = guide > 0 && val > guide;
    const rawLabel = d.label || d.dayLabel || '';
    const iso = d.iso || d.date || '';

    const fill = isActive
      ? (isOver ? 'var(--terracotta)' : 'var(--ink)')
      : (val === 0
        ? 'var(--border)'
        : (isOver ? 'var(--terracotta-soft)' : 'var(--border-strong)'));
    const stroke = (!isActive && isOver) ? ' stroke="var(--terracotta)" stroke-width="1"' : '';

    const valLabel = isActive
      ? `<text x="${(x + barW / 2).toFixed(1)}" y="${Math.max(12, y - 7).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${isOver ? 'var(--terracotta)' : 'var(--ink)'}">${esc(fmtShortINR(val))}</text>`
      : '';

    return `
      <g class="chart-bar-group${isActive ? ' is-active' : ''}" data-chart-day="${idx}" data-iso="${esc(iso)}" role="button" tabindex="0" aria-label="${esc(rawLabel)}: ${esc(fmtINR(val))}" style="cursor:pointer;">
        <rect x="${(padLeft + idx * slotW).toFixed(1)}" y="0" width="${slotW.toFixed(1)}" height="${height}" fill="transparent" />
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="${Math.min(7, barW / 2).toFixed(1)}" fill="${fill}"${stroke} />
        ${valLabel}
        <text x="${(x + barW / 2).toFixed(1)}" y="${(height - 10).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="${isActive ? '600' : '500'}" fill="${isActive ? 'var(--ink)' : 'var(--muted)'}">${esc(rawLabel)}</text>
      </g>
    `;
  }).join('');

  return `
    <svg class="chart-svg chart-daily" viewBox="0 0 ${width} ${height}" width="100%" preserveAspectRatio="xMidYMid meet" role="group" aria-label="7-day daily spending chart">
      <line x1="${padLeft}" y1="${baselineY}" x2="${width - padRight}" y2="${baselineY}" stroke="var(--border)" stroke-width="1" />
      ${guideSvg}
      ${barsSvg}
    </svg>
  `;
}

/**
 * 4-week spending comparison bar chart (W1–W4) against the weekly campus target dotted line.
 * @param {Array<{label?:string, spent?:number, amount?:number, target?:number, isCurrent?:boolean}>} weeklyBars
 * @param {number} [weeklyTarget]
 * @returns {string} Inline SVG string
 */
export function renderWeeklySpendChart(weeklyBars = [], weeklyTarget = 0) {
  const width = 320;
  const height = 168;
  const padTop = 26;
  const padBottom = 30;
  const padLeft = 18;
  const padRight = 18;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const baselineY = padTop + plotH;

  const items = weeklyBars.slice(0, 5);
  const count = Math.max(1, items.length);
  const target = Number(weeklyTarget) || Number(items[0]?.target) || 0;
  const maxVal = Math.max(
    target,
    ...items.map((w) => Number(w.spent ?? w.amount ?? 0)),
    500
  ) * 1.2;

  const targetY = target > 0 ? baselineY - (target / maxVal) * plotH : -1;
  const slotW = plotW / count;
  const barW = Math.min(38, slotW * 0.56);

  const guideSvg = targetY >= padTop - 4 && targetY <= baselineY
    ? `
      <line x1="${padLeft}" y1="${targetY.toFixed(1)}" x2="${width - padRight}" y2="${targetY.toFixed(1)}"
        stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3" opacity="0.7" />
      <text x="${width - padRight}" y="${Math.max(11, targetY - 5).toFixed(1)}" text-anchor="end"
        font-size="10" font-weight="500" fill="var(--muted)">Target ${esc(fmtShortINR(target))}</text>
    `
    : '';

  const barsSvg = items.map((w, idx) => {
    const val = Math.max(0, Number(w.spent ?? w.amount ?? 0));
    const barH = val > 0 ? Math.max(6, (val / maxVal) * plotH) : 3;
    const x = padLeft + idx * slotW + (slotW - barW) / 2;
    const y = baselineY - barH;
    const isCurrent = Boolean(w.isCurrent || idx === items.length - 1);
    const isOver = target > 0 && val > target;
    const label = w.label || `W${idx + 1}`;

    const fill = isCurrent
      ? (isOver ? 'var(--terracotta)' : 'var(--ink)')
      : (isOver ? 'var(--terracotta-soft)' : 'var(--border-strong)');
    const stroke = (!isCurrent && isOver) ? ' stroke="var(--terracotta)" stroke-width="1"' : '';

    return `
      <g class="chart-bar-group${isCurrent ? ' is-active' : ''}" data-chart-week="${idx}">
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="7" fill="${fill}"${stroke} />
        <text x="${(x + barW / 2).toFixed(1)}" y="${Math.max(12, y - 6).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="${isCurrent ? '600' : '500'}" fill="${isCurrent ? (isOver ? 'var(--terracotta)' : 'var(--ink)') : 'var(--muted)'}">${esc(fmtShortINR(val))}</text>
        <text x="${(x + barW / 2).toFixed(1)}" y="${(height - 10).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="${isCurrent ? '600' : '500'}" fill="${isCurrent ? 'var(--ink)' : 'var(--muted)'}">${esc(label)}</text>
      </g>
    `;
  }).join('');

  return `
    <svg class="chart-svg chart-weekly" viewBox="0 0 ${width} ${height}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Weekly spending comparison chart">
      <line x1="${padLeft}" y1="${baselineY}" x2="${width - padRight}" y2="${baselineY}" stroke="var(--border)" stroke-width="1" />
      ${guideSvg}
      ${barsSvg}
    </svg>
  `;
}

/**
 * Horizontal proportion bars for top spending tags. Clicking a row filters Log by that tag.
 * @param {Array<{tag:string, total?:number, spent?:number, amount?:number, count?:number}>} tagBreakdown
 * @param {string|null} [activeTag=null]
 * @returns {string} HTML string
 */
export function renderTagLeakBars(tagBreakdown = [], activeTag = null) {
  if (!tagBreakdown.length) {
    return `<div class="empty-state">Add #tags to expenses to reveal spending leaks here.</div>`;
  }

  const normalized = tagBreakdown.slice(0, 6).map((item) => ({
    tag: String(item.tag || '').replace(/^#/, ''),
    amount: Math.max(0, Number(item.total ?? item.spent ?? item.amount ?? 0)),
    count: Number(item.count) || 0,
  }));

  const maxVal = Math.max(...normalized.map((i) => i.amount), 1);
  const cleanActive = activeTag ? String(activeTag).replace(/^#/, '').toLowerCase() : null;

  return normalized.map((item) => {
    const pct = Math.max(4, Math.round((item.amount / maxVal) * 100));
    const isActive = cleanActive && item.tag.toLowerCase() === cleanActive;
    return `
      <button type="button" class="tag-bar-row${isActive ? ' active' : ''}" data-filter-tag="#${esc(item.tag)}">
        <span class="tag-bar-label">#${esc(item.tag)}</span>
        <span class="tag-bar-track">
          <span class="tag-bar-fill" style="width:${pct}%;"></span>
        </span>
        <span class="tag-bar-val num">${esc(fmtINR(item.amount))}</span>
      </button>
    `;
  }).join('');
}

export { BAR_PALETTE };
