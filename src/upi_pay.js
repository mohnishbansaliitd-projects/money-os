// Money OS — IITD Edition (v8)
// Zero-dependency UPI QR parser, Campus QR smart matcher & PhonePe / GPay deep-link builder

import { classifyIITDMerchant } from './upi_parser.js';

const VPA_REGEX = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/;
const MERCHANT_PARAM_KEYS = ['mc', 'mode', 'orgid', 'sign', 'mid', 'msid', 'mtid', 'tr', 'url'];
const RESERVED_LINK_KEYS = new Set(['pa', 'pn', 'am', 'cu', 'tn']);

const MCC_BUCKET_RULES = {
  '5813': { bucketId: 'parties', tags: ['#party', '#liquor'] },
  '5812': { bucketId: 'campus', tags: ['#campus', '#food'] },
  '5814': { bucketId: 'campus', tags: ['#campus', '#food'] },
  '5411': { bucketId: 'campus', tags: ['#food'] },
  '5499': { bucketId: 'campus', tags: ['#food'] },
  '4121': { bucketId: 'commute', tags: ['#commute'] },
  '4111': { bucketId: 'commute', tags: ['#commute'] },
  '5912': { bucketId: 'essentials', tags: ['#essentials'] },
  '7230': { bucketId: 'essentials', tags: ['#grooming'] },
  '7210': { bucketId: 'essentials', tags: ['#essentials'] },
  '5942': { bucketId: 'books', tags: ['#books'] },
  '5943': { bucketId: 'books', tags: ['#books'] },
};

function normName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function parseUpiQRString(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1) Full upi://pay?... QR payload
  if (/^upi:\/\/pay/i.test(trimmed)) {
    const qIdx = trimmed.indexOf('?');
    if (qIdx === -1) return null;
    const params = new URLSearchParams(trimmed.slice(qIdx + 1));
    const pa = (params.get('pa') || '').trim();
    if (!VPA_REGEX.test(pa)) return null;

    const pn = (params.get('pn') || '').trim();
    const tn = (params.get('tn') || '').trim();
    const amRaw = (params.get('am') || '').trim();
    const amNum = amRaw ? Number(amRaw.replace(/,/g, '')) : NaN;
    const am = Number.isFinite(amNum) && amNum > 0 ? amNum : null;

    const rawParams = {};
    for (const key of MERCHANT_PARAM_KEYS) {
      const val = params.get(key);
      if (val && val.trim()) rawParams[key] = val.trim();
    }

    const isMerchantLikely = Boolean(
      rawParams.mc ||
        rawParams.sign ||
        rawParams.orgid ||
        rawParams.mid ||
        /^(?:paytmqr|merchant|bharatpe|q\d)/i.test(pa)
    );

    return {
      pa,
      pn,
      am,
      tn,
      rawParams,
      rawQr: /^upi:\/\/pay\?/i.test(trimmed) ? trimmed : '',
      isMerchantLikely,
    };
  }

  // 2) Bare VPA (e.g. merchant@okaxis, paytmqr123@paytm)
  if (VPA_REGEX.test(trimmed)) {
    return {
      pa: trimmed,
      pn: '',
      am: null,
      tn: '',
      rawParams: {},
      rawQr: '',
      isMerchantLikely: /^(?:paytmqr|merchant|bharatpe|q\d)/i.test(trimmed),
    };
  }

  return null;
}

export function findSavedPayeeByQR(savedPayees, parsedQR) {
  if (!Array.isArray(savedPayees) || !parsedQR || !parsedQR.pa) return null;
  const targetPa = String(parsedQR.pa).trim().toLowerCase();
  const targetMid = String(parsedQR.rawParams?.mid || '').trim();
  const targetOrg = String(parsedQR.rawParams?.orgid || '').trim();
  const targetPn = normName(parsedQR.pn);

  // 1) Exact case-insensitive VPA match
  const byPa = savedPayees.find(
    (p) => p && typeof p.pa === 'string' && p.pa.trim().toLowerCase() === targetPa
  );
  if (byPa) return byPa;

  // 2) Matching merchant ID (mid) if non-empty
  if (targetMid) {
    const byMid = savedPayees.find(
      (p) => p && p.rawParams && String(p.rawParams.mid || '').trim() === targetMid
    );
    if (byMid) return byMid;
  }

  // 3) Matching orgid + normalized payee name
  if (targetOrg && targetPn) {
    const byOrgPn = savedPayees.find(
      (p) =>
        p &&
        p.rawParams &&
        String(p.rawParams.orgid || '').trim() === targetOrg &&
        normName(p.pn || p.name) === targetPn
    );
    if (byOrgPn) return byOrgPn;
  }

  return null;
}

export function guessBucketFromQR(parsedQR) {
  if (!parsedQR || typeof parsedQR !== 'object') {
    return { bucketId: 'campus', tags: ['#campus'], note: 'UPI Payment' };
  }
  const label = String(parsedQR.pn || parsedQR.pa || 'UPI Payment').trim();
  const lower = `${parsedQR.pn || ''} ${parsedQR.pa || ''} ${parsedQR.tn || ''}`.toLowerCase();
  const mc = String(parsedQR.rawParams?.mc || '').trim();

  if (mc && MCC_BUCKET_RULES[mc]) {
    let { bucketId, tags } = MCC_BUCKET_RULES[mc];
    if ((mc === '5812' || mc === '5814') && /\b(?:sda|momos?|swiggy|zomato)\b/.test(lower)) {
      bucketId = 'sda';
      tags = ['#sda', '#food'];
    } else if ((mc === '5411' || mc === '5499') && /\b(?:eggs?|whey|amul|paneer|protein)\b/.test(lower)) {
      bucketId = 'protein';
      tags = ['#protein', '#gym'];
    }
    return {
      bucketId,
      tags: [...tags],
      note: parsedQR.pn || label,
    };
  }

  const fallback = classifyIITDMerchant(label, parsedQR.am || 0);
  return {
    bucketId: fallback.bucketId,
    tags: (fallback.tags || []).filter((t) => t !== '#upi'),
    note: parsedQR.pn || fallback.note || label,
  };
}

const PAY_APP_SCHEMES = {
  gpay: { bare: 'tez://', pay: 'tez://upi/pay?' },
  phonepe: { bare: 'phonepe://', pay: 'phonepe://pay?' },
  paytm: { bare: 'paytmmp://', pay: 'paytmmp://pay?' },
};

export function hasSignedQrParam(rawQr) {
  if (typeof rawQr !== 'string') return false;
  const trimmed = rawQr.trim();
  if (!/^upi:\/\/pay\?/i.test(trimmed)) return false;
  const query = trimmed.slice(trimmed.indexOf('?') + 1);
  return /(?:^|&)sign=[^&]+/i.test(query);
}

export function buildUpiPaymentURL({
  app = 'phonepe',
  pa = '',
  pn = '',
  amount = 0,
  note = '',
  rawParams = {},
  rawQr = '',
  preserveSigned = true,
} = {}) {
  const key = String(app || 'phonepe').toLowerCase();
  const scheme = PAY_APP_SCHEMES[key] || PAY_APP_SCHEMES.phonepe;
  const cleanRawQr = typeof rawQr === 'string' ? rawQr.trim() : '';

  // Untouched signed merchant QR mode: swap ONLY the scheme prefix so NPCI
  // cryptographic signatures (sign=) are never invalidated by mutating am/tn/order.
  if (preserveSigned !== false && hasSignedQrParam(cleanRawQr)) {
    const query = cleanRawQr.slice(cleanRawQr.indexOf('?') + 1);
    return scheme.pay + query;
  }

  const cleanPa = String(pa || '').trim();
  if (!cleanPa) {
    return scheme.bare;
  }

  const params = new URLSearchParams();
  params.set('pa', cleanPa);

  const cleanPn = String(pn || '').trim();
  if (cleanPn) params.set('pn', cleanPn);

  const numAmt = Number(amount);
  if (Number.isFinite(numAmt) && numAmt > 0) {
    params.set('am', numAmt.toFixed(2));
  }

  params.set('cu', 'INR');

  const cleanNote = String(note || '').trim();
  if (cleanNote) params.set('tn', cleanNote);

  if (rawParams && typeof rawParams === 'object' && !Array.isArray(rawParams)) {
    for (const [k, v] of Object.entries(rawParams)) {
      if (RESERVED_LINK_KEYS.has(k.toLowerCase())) continue;
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        params.set(k, String(v).trim());
      }
    }
  }

  // Prefer %20 over + for broad PhonePe/GPay/Paytm iOS parser compatibility
  const query = params.toString().replace(/\+/g, '%20');
  return scheme.pay + query;
}

export function buildStoreHandoffURL(store, { app = 'gpay', amount = 0, note = '' } = {}) {
  const key = String(app || 'gpay').toLowerCase();
  const scheme = PAY_APP_SCHEMES[key] || PAY_APP_SCHEMES.gpay;
  const rawUri = typeof (store?.upiUriRaw ?? store?.rawQr) === 'string'
    ? String(store.upiUriRaw ?? store.rawQr).trim()
    : '';
  const numAmt = Number(amount) || 0;

  // Never inject am= or tn= into signed merchant QRs or zero-amount handoffs:
  // swap ONLY the scheme prefix so the raw UPI payload stays byte-for-byte untouched.
  if (/^upi:\/\/pay\?/i.test(rawUri) && (hasSignedQrParam(rawUri) || numAmt <= 0)) {
    const query = rawUri.slice(rawUri.indexOf('?') + 1);
    return scheme.pay + query;
  }

  return buildUpiPaymentURL({
    app: key,
    pa: store?.vpa || store?.pa || '',
    pn: store?.payeeName || store?.pn || store?.name || '',
    amount: Math.max(0, numAmt),
    note,
    rawParams: store?.rawParams || {},
    rawQr: rawUri,
  });
}

export function buildPayeeQRPayload(payee) {
  if (!payee || typeof payee !== 'object') return '';
  const rawQr = typeof (payee.upiUriRaw ?? payee.rawQr) === 'string'
    ? String(payee.upiUriRaw ?? payee.rawQr).trim()
    : '';
  if (/^upi:\/\/pay\?/i.test(rawQr)) {
    return rawQr;
  }
  const cleanPa = String(payee.vpa ?? payee.pa ?? '').trim();
  if (!cleanPa) return '';

  const params = new URLSearchParams();
  params.set('pa', cleanPa);
  const cleanPn = String(payee.payeeName || payee.pn || payee.name || '').trim();
  if (cleanPn) params.set('pn', cleanPn);
  params.set('cu', 'INR');
  if (payee.rawParams && typeof payee.rawParams === 'object' && !Array.isArray(payee.rawParams)) {
    for (const [k, v] of Object.entries(payee.rawParams)) {
      if (RESERVED_LINK_KEYS.has(k.toLowerCase())) continue;
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        params.set(k, String(v).trim());
      }
    }
  }
  return `upi://pay?${params.toString().replace(/\+/g, '%20')}`;
}

export function formatPayeeBadge(payee) {
  const rawUri = typeof (payee?.upiUriRaw ?? payee?.rawQr) === 'string'
    ? String(payee.upiUriRaw ?? payee.rawQr).trim()
    : '';
  if (hasSignedQrParam(rawUri) || payee?.rawParams?.mc || payee?.rawParams?.sign) {
    return 'Verified QR';
  }
  if (typeof (payee?.vpa ?? payee?.pa) === 'string' && String(payee.vpa ?? payee.pa).trim()) {
    return 'UPI ID set';
  }
  return 'Add UPI ID';
}
