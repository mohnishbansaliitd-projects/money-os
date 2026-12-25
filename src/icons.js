/**
 * Money OS — IITD Edition
 * Crisp 1.5px-stroke monochrome inline SVG icon helper (zero emoji).
 */

const PATHS = {
  home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5"/>',
  chart: '<path d="M4 20h16"/><rect x="5.5" y="12" width="3" height="6" rx="0.8"/><rect x="10.5" y="8" width="3" height="10" rx="0.8"/><rect x="15.5" y="4" width="3" height="14" rx="0.8"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  check: '<path d="M20 6.5L9.5 17 4 11.5"/>',
  dumbbell: '<path d="M6.5 7v10M17.5 7v10M4 9.5v5M20 9.5v5M6.5 12h11"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5z"/>',
  coffee: '<path d="M17 8h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8z"/><path d="M7.5 3.5v2M11 3.5v2M14.5 3.5v2"/>',
  cup: '<path d="M6 8h12l-1.3 11a1.5 1.5 0 0 1-1.5 1.3H8.8a1.5 1.5 0 0 1-1.5-1.3L6 8z"/><path d="M5 8h14"/><path d="M9.5 8l1-4h3"/>',
  utensils: '<path d="M5.5 3v6a2.5 2.5 0 0 0 5 0V3M8 3v18"/><path d="M17.5 3c-1.8 0-3 2-3 4.8 0 2 1 3.4 2.3 3.8V21h1.4v-9.4c0-.5 0-8.6-.7-8.6z"/>',
  train: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M8.5 13.5h.01M15.5 13.5h.01M8 17l-2 4M16 17l2 4M9 20h6"/>',
  car: '<path d="M5 11l1.8-5A2 2 0 0 1 8.7 4.7h6.6a2 2 0 0 1 1.9 1.3L19 11"/><rect x="3.5" y="11" width="17" height="6.5" rx="2"/><circle cx="7.5" cy="14.5" r="1" fill="currentColor" stroke="none"/><circle cx="16.5" cy="14.5" r="1" fill="currentColor" stroke="none"/><path d="M6 17.5v2M18 17.5v2"/>',
  book: '<path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v16H7a2.5 2.5 0 0 0-2.5 2.5v-16z"/><path d="M4.5 19A2.5 2.5 0 0 1 7 16.5h12.5"/><path d="M9 7.5h6"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v7.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V12M12 8v13"/><path d="M12 8S10 3.5 7.5 3.5a2 2 0 0 0 0 4.5H12zm0 0s2-4.5 4.5-4.5a2 2 0 0 1 0 4.5H12z"/>',
  shield: '<path d="M12 3l7.5 3v5.5c0 4.8-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.7-7.5-9.5V6L12 3z"/><path d="M9 12l2.1 2.1L15.2 10"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  download: '<path d="M12 4v11m0 0l-4-4m4 4l4-4"/><path d="M4.5 17v1.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V17"/>',
  upload: '<path d="M12 15V4m0 0L8 8m4-4l4 4"/><path d="M4.5 17v1.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V17"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  trash: '<path d="M4.5 6.5h15M9.5 6.5V4.8A1.3 1.3 0 0 1 10.8 3.5h2.4a1.3 1.3 0 0 1 1.3 1.3v1.7M6.5 6.5l.9 12.2a1.5 1.5 0 0 0 1.5 1.3h6.2a1.5 1.5 0 0 0 1.5-1.3l.9-12.2"/><path d="M10 10.5v5.5M14 10.5v5.5"/>',
  edit: '<path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 8.5l2 2"/>',
  'arrow-right': '<path d="M5 12h14m0 0l-5-5m5 5l-5 5"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  sparkles: '<path d="M12 3l1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3z"/><path d="M19 16l.7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16z"/>',
  rotate: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>',
  'chevron-left': '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  'chevron-right': '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
  'chevron-down': '<path d="M6 9.5l6 6 6-6"/>',
  'chevron-up': '<path d="M6 14.5l6-6 6 6"/>',
  eye: '<path d="M2.2 12s3.6-6.5 9.8-6.5 9.8 6.5 9.8 6.5-3.6 6.5-9.8 6.5S2.2 12 2.2 12z"/><circle cx="12" cy="12" r="2.8"/>',
  'eye-off': '<path d="M9.9 5.8A9.8 9.8 0 0 1 12 5.5c6.2 0 9.8 6.5 9.8 6.5a17.2 17.2 0 0 1-3.3 4.1"/><path d="M6.6 6.6C4.1 8.4 2.2 12 2.2 12s3.6 6.5 9.8 6.5c1.7 0 3.2-.4 4.5-1"/><path d="M10.1 10.1a2.8 2.8 0 0 0 3.8 3.8"/><path d="M3.5 3.5l17 17"/>',
  'corner-down-left': '<path d="M9 10l-5 5 5 5"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/>',
  bag: '<path d="M6 8h12l1 11.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  trending: '<path d="M4 16.5l5.5-5.5 3.8 3.8L20 8"/><path d="M15 8h5v5"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2.2"/><path d="M16 12.5h5"/><circle cx="16.5" cy="12.5" r="0.8" fill="currentColor" stroke="none"/><path d="M5.5 6l10.2-2.2A1.5 1.5 0 0 1 17.5 5.3V6"/>',
  party: '<path d="M4 20l4.8-12.2 7.4 7.4L4 20z"/><path d="M14 5l.8 2M18 7l-1.5 1.4M19.5 11.5l-2-.3M10.5 3.5l-.5 2"/>',
  tag: '<path d="M20 12.5L12.5 20a1.8 1.8 0 0 1-2.5 0L4 14V4h10l6 6a1.8 1.8 0 0 1 0 2.5z"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/>',
  share: '<path d="M12 15V4m0 0L8 8m4-4l4 4"/><path d="M6 12H5a1.5 1.5 0 0 0-1.5 1.5v5A1.5 1.5 0 0 0 5 20h14a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 19 12h-1"/>',
  droplet: '<path d="M12 2.8s6.5 7.2 6.5 12a6.5 6.5 0 0 1-13 0c0-4.8 6.5-12 6.5-12z"/>',
  repeat: '<path d="M17 3l3.5 3.5L17 10"/><path d="M3.5 11V9a2.5 2.5 0 0 1 2.5-2.5h14.5"/><path d="M7 21l-3.5-3.5L7 14"/><path d="M20.5 13v2a2.5 2.5 0 0 1-2.5 2.5H3.5"/>',
  zap: '<path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12l1-8z"/>',
  bike: '<circle cx="6.5" cy="17" r="3.2"/><circle cx="17.5" cy="17" r="3.2"/><path d="M6.5 17l4.2-8h3.8l3 8M9.5 9h3.5M14.5 9l1.2-2.5H18M10.7 9l2.6 8"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1"/>',
  smartphone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18h3"/>',
  'file-text': '<path d="M14 2.8H6.5A1.5 1.5 0 0 0 5 4.3v15.4a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V8l-5-5.2z"/><path d="M14 2.8V8h5M8.5 12.5h7M8.5 16h5"/>',
  users: '<path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20"/><circle cx="10" cy="7.5" r="3.2"/><path d="M20 20v-1.2a3 3 0 0 0-2.2-2.9M15.5 4.6a3 3 0 0 1 0 5.8"/>',
  cloud: '<path d="M6.8 18.5h10.7a4 4 0 0 0 .8-7.9A5.8 5.8 0 0 0 7 9.2a4.3 4.3 0 0 0-.2 9.3z"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4.5V11h-6.5"/>',
  link: '<path d="M10 13.5a4.5 4.5 0 0 0 6.4 0l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4L11 6"/><path d="M14 10.5a4.5 4.5 0 0 0-6.4 0L5 13.1a4.5 4.5 0 0 0 6.4 6.4L13 18"/>',
  inbox: '<path d="M4 13l2.2-7.5A2 2 0 0 1 8.1 4h7.8a2 2 0 0 1 1.9 1.5L20 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-5z"/><path d="M4 13h4.5l1.5 2.5h4L15.5 13H20"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4l-9.5 9.5"/><path d="M18 13.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V7.5A1.5 1.5 0 0 1 5 6h5.5"/>',
  qr: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><path d="M14 14h2.5v2.5H14zM18 14h2.5v2.5M14 18h2.5v2.5M18 18.5h2.5V21"/>',
  send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4 18-7z"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M5 12h14"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
  layout: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
};

/**
 * Return an inline SVG icon string with crisp 1.5px stroke.
 * @param {string} name
 * @param {number} [size=20]
 * @param {string} [className='']
 * @returns {string}
 */
export function icon(name, size = 20, className = '') {
  const body = PATHS[name] || PATHS.tag;
  const cls = className ? ` class="icon icon-${name} ${className}"` : ` class="icon icon-${name}"`;
  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/**
 * Map a bucket id or icon hint to a monochrome icon name.
 * @param {string} bucketId
 * @returns {string}
 */
export function bucketIconName(bucketId) {
  switch (bucketId) {
    case 'protein': return 'dumbbell';
    case 'parties':
    case 'party': return 'moon';
    case 'campus':
    case 'campus_fun': return 'coffee';
    case 'sda': return 'utensils';
    case 'commute':
    case 'travel': return 'train';
    case 'essentials': return 'droplet';
    case 'subscriptions':
    case 'subs': return 'repeat';
    case 'books':
    case 'study': return 'book';
    case 'wishlist': return 'gift';
    case 'buffer':
    case 'sip': return 'shield';
    default: return 'wallet';
  }
}

export { PATHS };
