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
        stroke="var(--chart-guide)" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.85" />
      <text x="${width - padRight}" y="${Math.max(11, guideY - 5).toFixed(1)}" text-anchor="end"
        font-size="10" font-weight="500" fill="var(--muted)">Pace <tspan class="privacy-val">${esc(fmtShortINR(guide))}</tspan></text>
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
      ? `<text x="${(x + barW / 2).toFixed(1)}" y="${Math.max(12, y - 7).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${isOver ? 'var(--terracotta)' : 'var(--ink)'}" class="privacy-val">${esc(fmtShortINR(val))}</text>`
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
        stroke="var(--chart-guide)" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.85" />
      <text x="${width - padRight}" y="${Math.max(11, targetY - 5).toFixed(1)}" text-anchor="end"
        font-size="10" font-weight="500" fill="var(--muted)">Target <tspan class="privacy-val">${esc(fmtShortINR(target))}</tspan></text>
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
        <text x="${(x + barW / 2).toFixed(1)}" y="${Math.max(12, y - 6).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="${isCurrent ? '600' : '500'}" fill="${isCurrent ? (isOver ? 'var(--terracotta)' : 'var(--ink)') : 'var(--muted)'}" class="privacy-val">${esc(fmtShortINR(val))}</text>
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
        <span class="tag-bar-val num privacy-val">${esc(fmtINR(item.amount))}</span>
      </button>
    `;
  }).join('');
}

/**
 * Ref 01 — Copilot Money × Stitch v10 full-width hero pacing curve.
 * Plots dotted ideal cumulative spend, soft area fill under actual spend,
 * solid actual curve, halo endpoint dot, and optional axis metadata.
 * @param {Array<{day:number, actual:number, ideal:number}>} pacingSeries
 * @param {'sage'|'amber'|'terracotta'} [status='sage']
 * @param {{startLabel?:string, midLabel?:string, midSpentHtml?:string, endLabel?:string}|null} [meta=null]
 * @returns {string} HTML string
 */
export function renderHeroPacingCurve(pacingSeries = [], status = 'sage', meta = null) {
  const safeStatus = ['sage', 'amber', 'terracotta'].includes(status) ? status : 'sage';
  const width = 320;
  const height = 66;
  const padX = 4;
  const padTop = 8;
  const padBottom = 8;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;
  const baselineY = height - padBottom;

  const series = Array.isArray(pacingSeries) ? pacingSeries : [];
  const axisHtml = meta
    ? `
      <div class="v10-pace-axis">
        <span>${esc(meta.startLabel || '')}</span>
        <span class="today-mark">${esc(meta.midLabel || '')}${meta.midSpentHtml ? ` · <span class="privacy-val">${meta.midSpentHtml}</span>` : ''}</span>
        <span>${esc(meta.endLabel || '')}</span>
      </div>
    `
    : '';

  if (series.length < 2) {
    return `
      <div class="v10-pace-wrap" role="img" aria-label="No routine spend pace yet">
        <svg class="v10-pace-svg" viewBox="0 0 ${width} ${height}" width="100%" height="66" preserveAspectRatio="none">
          <line x1="${padX}" y1="${baselineY}" x2="${width - padX}" y2="${baselineY}" class="pace-ideal" stroke="var(--chart-guide)" stroke-width="1.5" stroke-dasharray="3 4" stroke-linecap="round" />
        </svg>
        ${axisHtml}
      </div>
    `;
  }

  const maxVal = Math.max(
    ...series.map((p) => Math.max(Number(p.actual) || 0, Number(p.ideal) || 0)),
    100
  ) * 1.12;

  const toX = (i) => padX + (i / Math.max(1, series.length - 1)) * plotW;
  const toY = (v) => baselineY - (Math.max(0, Number(v) || 0) / maxVal) * plotH;

  const idealD = series.map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(p.ideal).toFixed(1)}`).join(' ');
  const actualD = series.map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(p.actual).toFixed(1)}`).join(' ');
  const lastIdx = series.length - 1;
  const endX = toX(lastIdx).toFixed(1);
  const endY = toY(series[lastIdx].actual).toFixed(1);
  const areaD = `${actualD} L${endX},${baselineY.toFixed(1)} L${toX(0).toFixed(1)},${baselineY.toFixed(1)} Z`;

  return `
    <div class="v10-pace-wrap" role="img" aria-label="Cumulative routine spend pace curve">
      <svg class="v10-pace-svg" viewBox="0 0 ${width} ${height}" width="100%" height="66" preserveAspectRatio="xMidYMid meet">
        <path d="${idealD}" fill="none" class="pace-ideal" stroke-dasharray="3 4" stroke-linecap="round" />
        <path d="${areaD}" class="pace-area is-${safeStatus}" />
        <path d="${actualD}" fill="none" class="pace-actual is-${safeStatus}" stroke-linecap="round" />
        <circle cx="${endX}" cy="${endY}" r="4.5" class="pace-dot is-${safeStatus}" stroke="var(--surface)" stroke-width="2" />
      </svg>
      ${axisHtml}
    </div>
  `;
}

const SANKEY_COLORS = {
  sage: 'var(--sage, #2F5D50)',
  ink: 'var(--ink, #141413)',
  terracotta: 'var(--terracotta, #B5543A)',
  amber: 'var(--amber, #A8762E)',
  muted: 'var(--muted, #8E8D89)',
};

/**
 * Ref 11 — Monarch Money inspired interactive Cash Flow Sankey SVG.
 * @param {{totalInflow:number, overspent?:number, nodes:Array<{id:string, label:string, amount:number, pct:number, colorKey:string}>}} sankeyFlow
 * @param {string|null} [activeNodeId=null]
 * @param {boolean} [privacyMode=false]
 * @returns {string} HTML string
 */
export function renderCashFlowSankey(sankeyFlow, activeNodeId = null, privacyMode = false) {
  const width = 340;
  const height = 236;
  const inflow = Math.max(0, Number(sankeyFlow?.totalInflow) || 0);
  const overspent = Math.max(0, Number(sankeyFlow?.overspent) || 0);
  const nodes = Array.isArray(sankeyFlow?.nodes) ? sankeyFlow.nodes : [];

  if (inflow <= 0 || !nodes.length) {
    return `<div class="empty-state">Set a monthly allowance to visualize cash flow.</div>`;
  }

  const leftX = 12;
  const leftW = 10;
  const rightX = 188;
  const rightW = 10;
  const padY = 22;
  const gap = 10;
  const usableH = height - padY * 2;
  const totalNodeAmt = nodes.reduce((s, n) => s + Math.max(0, Number(n.amount) || 0), 0);
  const flowTotal = Math.max(inflow, totalNodeAmt, 1);

  // Target heights (ensure >= 12px for active lanes, >= 8px for zero-value lanes)
  const rawHeights = nodes.map((n) => {
    const a = Math.max(0, Number(n.amount) || 0);
    return a > 0 ? Math.max(12, (a / flowTotal) * (usableH - gap * (nodes.length - 1))) : 8;
  });
  const totalRightH = rawHeights.reduce((s, h) => s + h, 0) + gap * (nodes.length - 1);
  const scaleR = totalRightH > usableH ? usableH / totalRightH : 1;

  let curRightY = padY + (usableH - (rawHeights.reduce((s, h) => s + h * scaleR, 0) + gap * (nodes.length - 1))) / 2;
  let curLeftY = padY;
  const leftH = usableH;

  // First pass: compute exact proportional ribbon & bar geometry
  const layout = nodes.map((n, idx) => {
    const amt = Math.max(0, Number(n.amount) || 0);
    const pct = Number.isFinite(Number(n.pct)) ? Math.round(Number(n.pct)) : Math.round((amt / flowTotal) * 100);
    const color = SANKEY_COLORS[n.colorKey] || SANKEY_COLORS.muted;

    const rH = Math.max(5, rawHeights[idx] * scaleR);
    const rY0 = curRightY;
    const rY1 = rY0 + rH;
    curRightY = rY1 + gap;

    const lH = amt > 0 ? Math.max(3, (amt / flowTotal) * leftH) : 1.5;
    const lY0 = curLeftY;
    const lY1 = Math.min(padY + leftH, lY0 + lH);
    curLeftY = Math.min(padY + leftH, lY1);

    return { n, amt, pct, color, rH, rY0, rY1, lY0, lY1, midY: (rY0 + rY1) / 2, labelY: (rY0 + rY1) / 2 };
  });

  // Second pass: collision-avoidance for 2-line right-side labels (top-down + bottom-up clamp)
  const MIN_LABEL_GAP = 34;
  const minLabelY = 26;
  const maxLabelY = height - 16;
  for (let i = 0; i < layout.length; i += 1) {
    if (i === 0) {
      layout[i].labelY = Math.max(minLabelY, layout[i].midY);
    } else {
      layout[i].labelY = Math.max(layout[i].midY, layout[i - 1].labelY + MIN_LABEL_GAP);
    }
  }
  for (let i = layout.length - 1; i >= 0; i -= 1) {
    if (i === layout.length - 1) {
      layout[i].labelY = Math.min(maxLabelY, layout[i].labelY);
    } else {
      layout[i].labelY = Math.min(layout[i].labelY, layout[i + 1].labelY - MIN_LABEL_GAP);
    }
  }
  if (layout.length && layout[0].labelY < minLabelY) {
    layout[0].labelY = minLabelY;
    for (let i = 1; i < layout.length; i += 1) {
      layout[i].labelY = Math.max(layout[i].labelY, layout[i - 1].labelY + MIN_LABEL_GAP);
    }
  }

  const hasActive = Boolean(activeNodeId && nodes.some((n) => n.id === activeNodeId));
  const ribbons = [];
  const targets = [];

  layout.forEach(({ n, amt, pct, color, rH, rY0, rY1, lY0, lY1, midY, labelY }) => {
    const isSel = hasActive && activeNodeId === n.id;
    const stateCls = hasActive ? (isSel ? ' is-active' : ' is-dimmed') : '';

    const x0 = leftX + leftW;
    const x1 = rightX;
    const cx = (x0 + x1) / 2;
    const d = `M${x0},${lY0.toFixed(1)} C${cx},${lY0.toFixed(1)} ${cx},${rY0.toFixed(1)} ${x1},${rY0.toFixed(1)} L${x1},${rY1.toFixed(1)} C${cx},${rY1.toFixed(1)} ${cx},${lY1.toFixed(1)} ${x0},${lY1.toFixed(1)} Z`;

    ribbons.push(
      `<path d="${d}" fill="${color}" class="sankey-ribbon${stateCls}" data-sankey-node="${esc(n.id)}" role="button" tabindex="0" aria-label="${esc(n.label)}: ${esc(fmtINR(amt))} (${pct}%)" />`
    );

    const labelOp = hasActive ? (isSel ? '1' : '0.4') : '1';
    const shortAmt = fmtShortINR(amt);
    const shifted = Math.abs(labelY - midY) > 3;
    const leaderSvg = shifted
      ? `<path d="M${rightX + rightW + 1},${midY.toFixed(1)} L${rightX + rightW + 7},${midY.toFixed(1)} L${rightX + rightW + 11},${labelY.toFixed(1)} L${rightX + rightW + 15},${labelY.toFixed(1)}" fill="none" stroke="var(--border-strong, #D6D3CB)" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" />`
      : '';
    const textX = shifted ? rightX + rightW + 18 : rightX + rightW + 10;

    targets.push(`
      <g data-sankey-node="${esc(n.id)}" role="button" tabindex="0" style="cursor:pointer;opacity:${labelOp};transition:opacity 160ms ease-out;">
        <rect x="${rightX}" y="${rY0.toFixed(1)}" width="${rightW}" height="${rH.toFixed(1)}" rx="3" fill="${color}" />
        ${leaderSvg}
        <text x="${textX}" y="${(labelY - 6).toFixed(1)}" dominant-baseline="middle" font-size="11" font-weight="${isSel ? '700' : '600'}" fill="var(--ink, #141413)">${esc(n.label)}</text>
        <text x="${textX}" y="${(labelY + 7.5).toFixed(1)}" dominant-baseline="middle" font-size="10" font-weight="500" fill="var(--muted, #6B6A66)" style="font-variant-numeric:tabular-nums;">${pct}% · <tspan class="privacy-val">${esc(shortAmt)}</tspan></text>
      </g>
    `);
  });

  const overspentHtml = overspent > 0
    ? `<div class="muted" style="font-size:11px;margin-top:6px;">Overspent by <span class="terracotta privacy-val" style="font-weight:650;">${esc(fmtINR(overspent))}</span> above monthly allowance.</div>`
    : '';

  return `
    <div class="sankey-wrap" data-privacy-active="${privacyMode ? 'true' : 'false'}">
      <svg class="sankey-svg" viewBox="0 0 ${width} ${height}" width="100%" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Monthly cash flow Sankey diagram">
        <rect x="${leftX}" y="${padY}" width="${leftW}" height="${leftH}" rx="4" fill="var(--ink, #141413)" />
        <text x="${leftX}" y="12" font-size="10" font-weight="600" fill="var(--muted, #6B6A66)" letter-spacing="0.04em">INFLOW · <tspan class="privacy-val">${esc(fmtShortINR(inflow))}</tspan></text>
        ${ribbons.join('')}
        ${targets.join('')}
      </svg>
      ${overspentHtml}
    </div>
  `;
}

export { BAR_PALETTE };
