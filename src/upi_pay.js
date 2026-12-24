// Money OS — IITD Edition (v5)
// Zero-dependency UPI QR parser & PhonePe / GPay deep-link builder

const VPA_REGEX = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/;
const MERCHANT_PARAM_KEYS = ['mc', 'mode', 'orgid', 'sign', 'mid', 'msid', 'mtid', 'url'];
const RESERVED_LINK_KEYS = new Set(['pa', 'pn', 'am', 'cu', 'tn']);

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
      rawParams,
      isMerchantLikely,
    };
  }

  // 2) Bare VPA (e.g. merchant@okaxis, paytmqr123@paytm)
  if (VPA_REGEX.test(trimmed)) {
    return {
      pa: trimmed,
      pn: '',
      rawParams: {},
      isMerchantLikely: /^(?:paytmqr|merchant|bharatpe|q\d)/i.test(trimmed),
    };
  }

  return null;
}

export function buildUpiPaymentURL({
  app = 'phonepe',
  pa = '',
  pn = '',
  amount = 0,
  note = '',
  rawParams = {},
} = {}) {
  const isGPay = String(app || 'phonepe').toLowerCase() === 'gpay';
  const cleanPa = String(pa || '').trim();

  if (!cleanPa) {
    return isGPay ? 'tez://' : 'phonepe://';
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

  // Prefer %20 over + for broad PhonePe/GPay iOS parser compatibility
  const query = params.toString().replace(/\+/g, '%20');
  return (isGPay ? 'tez://upi/pay?' : 'phonepe://pay?') + query;
}

export function formatPayeeBadge(payee) {
  if (payee?.rawParams?.mc || payee?.rawParams?.sign) {
    return 'Verified QR';
  }
  if (typeof payee?.pa === 'string' && payee.pa.trim()) {
    return 'UPI ID set';
  }
  return 'Add UPI ID';
}
