// Money OS — IITD Edition (v2)
// 100% on-device SBI + ICICI UPI SMS / CSV / Deep-Link parser (zero external calls)

import { BUCKET_MAP, normalizeTag, todayISO } from './model.js';

export const SAMPLE_UPI_SMS = [
  'Dear UPI user A/C X1234 debited by 170.00 on date 24Dec26 trf to Night Mess IITD Refno 635812345678. If not u? call 1800111109. -SBI',
  'ICICI Bank Acct XX567 debited for Rs 140.00 on 24-Dec-26; SDA MOMOS CORNER credited. UPI:635855443322. Call 18002662 for dispute.',
  'Your A/C XXXXX123456 debited by Rs.500.00 on 23/12/26 towards UPI/YULU BIKES/635744556677 -SBI',
  'You have paid Rs 59.00 from ICICI A/c XX567 to SPOTIFY INDIA on 22-12-26. UPI Ref 635699887766.',
  'Your OTP for online transaction of Rs 2,500 is 482910. Do not share OTP with anyone. -SBI',
  'Dear Customer, Rs.5,000.00 has been credited to your A/c XX567 on 22-Dec-26 via UPI. Ref 635600001111.',
].join('\n\n');

const MONTH_MAP = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function pad2(n) {
  return String(n).padStart(2, '0');
}

function makeParsedId(idx) {
  return `upi-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

function parseFlexibleDate(str, fallbackISO) {
  if (!str || typeof str !== 'string') return fallbackISO;
  const s = str.trim();

  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(mo)}-${pad2(d)}`;
    }
  }

  // DD-Mon-YY(YY) or DDMonYY(YY) or DD Mon YYYY
  m = s.match(/\b(\d{1,2})[-\s]?([A-Za-z]{3,4})[-\s]?(\d{2}|\d{4})\b/);
  if (m) {
    const d = Number(m[1]);
    const mo = MONTH_MAP[m[2].toLowerCase()];
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    if (mo && d >= 1 && d <= 31) {
      return `${y}-${pad2(mo)}-${pad2(d)}`;
    }
  }

  // DD/MM/YY(YY) or DD-MM-YY(YY)
  m = s.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{2}|\d{4})\b/);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(mo)}-${pad2(d)}`;
    }
  }

  return fallbackISO;
}

function daysBetweenISO(a, b) {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  const da = Date.UTC(ay, am - 1, ad);
  const db = Date.UTC(by, bm - 1, bd);
  return Math.round(Math.abs(da - db) / 86400000);
}

function cleanMerchant(raw) {
  if (!raw) return 'UPI Payment';
  let s = String(raw)
    .replace(/^(?:upi[/:\s-]+|vpa\s+|trf\s+to\s+|towards\s+|info:\s*)/i, '')
    .replace(/\b(?:ref(?:\s*no)?|utr|rrn|avl\s*bal|if\s+not|call\s+\d+|dispute|credited|on\s+\d{1,2}).*$/i, '')
    .replace(/\s*\([^)]*ref[^)]*\)/gi, '')
    .replace(/^[/:;,\-\s]+|[/:;,\-\s.]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Handle UPI/MERCHANT/123456789012 or UPI/P2M/1234/MERCHANT
  if (/^upi\//i.test(s)) {
    const parts = s.split('/').filter(Boolean);
    const nonNumeric = parts.filter((p) => !/^(?:upi|p2m|p2p|cr|dr|\d{6,})$/i.test(p));
    if (nonNumeric.length) s = nonNumeric[0];
  } else if (s.includes('/')) {
    const parts = s.split('/').map((p) => p.trim()).filter(Boolean);
    const meaningful = parts.filter((p) => !/^(?:upi|p2m|p2p|cr|dr|imps|neft|\d{6,})$/i.test(p));
    if (meaningful.length) s = meaningful[0];
  }

  // Tidy VPA addresses like nescafe@ybl -> Nescafe
  if (s.includes('@') && !s.includes(' ')) {
    s = s.split('@')[0].replace(/[._-]+/g, ' ');
  }

  s = s.replace(/\s+/g, ' ').trim();
  if (!s) return 'UPI Payment';

  // Title-case all-caps merchant names
  if (s === s.toUpperCase() && s.length > 3) {
    s = s
      .toLowerCase()
      .replace(/\b([a-z])/g, (_, ch) => ch.toUpperCase())
      .replace(/\bIitd\b/g, 'IITD')
      .replace(/\bSda\b/g, 'SDA')
      .replace(/\bHkv\b/g, 'HKV')
      .replace(/\bDmrc\b/g, 'DMRC');
  }
  return s.slice(0, 48);
}

const GENERIC_VPA_HANDLES = new Set([
  'paytm',
  'paytmqr',
  'merchant',
  'bharatpe',
  'phonepe',
  'googlepay',
  'gpay',
  'upi',
  'admin',
  'payment',
  'payments',
  'store',
  'shop',
]);

function matchSavedPayeeForMerchant(merchant, rawContext, savedPayees) {
  if (!Array.isArray(savedPayees) || savedPayees.length === 0) return null;
  const hay = `${merchant || ''} ${rawContext || ''}`.toLowerCase();
  const normHay = hay.replace(/[^a-z0-9@._-]+/g, ' ').trim();
  if (!normHay) return null;

  for (const payee of savedPayees) {
    const resolvedBucket = payee?.bucketId || payee?.category;
    if (!payee || !resolvedBucket) continue;
    const pa = typeof (payee.pa ?? payee.vpa) === 'string' ? String(payee.pa ?? payee.vpa).trim().toLowerCase() : '';
    const pn = typeof (payee.pn ?? payee.payeeName) === 'string' ? String(payee.pn ?? payee.payeeName).trim().toLowerCase() : '';
    const name = typeof payee.name === 'string' ? payee.name.trim().toLowerCase() : '';
    const aliases = Array.isArray(payee.smsAliases) ? payee.smsAliases : [];

    // 1) Exact VPA
    if (pa && hay.includes(pa)) return { ...payee, bucketId: resolvedBucket };
    // 2) VPA handle (len >= 5, non-generic)
    if (pa.includes('@')) {
      const handle = pa.split('@')[0];
      if (handle.length >= 5 && !GENERIC_VPA_HANDLES.has(handle) && hay.includes(handle)) {
        return { ...payee, bucketId: resolvedBucket };
      }
    }
    // 3) Payee pn (len >= 4)
    if (pn.length >= 4 && hay.includes(pn)) return { ...payee, bucketId: resolvedBucket };
    // 4) Payee display name (len >= 4)
    if (name.length >= 4 && hay.includes(name)) return { ...payee, bucketId: resolvedBucket };
    // 5) Custom smsAliases (len >= 3)
    for (const alias of aliases) {
      const a = String(alias || '').trim().toLowerCase();
      if (a.length >= 3 && hay.includes(a)) return { ...payee, bucketId: resolvedBucket };
    }
  }
  return null;
}

export function classifyIITDMerchant(merchant, amount = 0, savedPayees = [], rawContext = '') {
  const matched = matchSavedPayeeForMerchant(merchant, rawContext, savedPayees);
  if (matched) {
    return {
      bucketId: matched.bucketId,
      tags: Array.from(new Set([...(Array.isArray(matched.tags) ? matched.tags : []), '#upi'])),
      note: matched.name || merchant || 'UPI Spend',
      matchedPayeeId: matched.id,
    };
  }

  const m = String(merchant || '').toLowerCase();
  const amt = Number(amount) || 0;

  // Specific multi-word checks first
  if (/zomato\s+dining|swiggy\s+dineout/.test(m)) {
    return { bucketId: 'parties', tags: ['#party', '#delhi', '#upi'], note: merchant || 'Dining Out' };
  }
  if (/blinkit\s+care|zepto\s+care/.test(m)) {
    return { bucketId: 'essentials', tags: ['#body-wash', '#grooming', '#upi'], note: merchant || 'Essentials' };
  }
  if (/amazon\s+books|bahrisons|kindle/.test(m)) {
    return { bucketId: 'books', tags: ['#books', '#upi'], note: merchant || 'Books' };
  }

  // Protein & Gym
  if (/\b(?:whey|myprotein|muscleblaze|fuel\s*one|optimum\s*nutrition|eggs?|paneer|amul|protein)\b/.test(m)) {
    return { bucketId: 'protein', tags: ['#protein', '#gym', '#upi'], note: merchant || 'Protein Fuel' };
  }

  // Subscriptions
  if (/\b(?:spotify|apple|icloud|youtube|netflix|openai|chatgpt|prime)\b/.test(m)) {
    return { bucketId: 'subscriptions', tags: ['#subscription', '#upi'], note: merchant || 'Subscription' };
  }

  // Commute (Yulu top-up flag when >= 100)
  if (/\byulu\b/.test(m)) {
    const isTopUp = amt >= 100;
    return {
      bucketId: 'commute',
      tags: ['#yulu', '#commute', '#upi'],
      note: isTopUp ? 'Yulu Wallet Top-Up' : merchant || 'Yulu Ride',
      ...(isTopUp ? { yuluTopUp: true } : {}),
    };
  }
  if (/\b(?:dmrc|metro|auto|rapido)\b/.test(m)) {
    const subTag = /metro|dmrc/.test(m) ? '#metro' : /auto/.test(m) ? '#auto' : '#commute';
    return { bucketId: 'commute', tags: [subTag, '#commute', '#upi'], note: merchant || 'Commute' };
  }

  // Delhi Parties, Liquor & Uber
  if (/\b(?:uber|ola|liquor|wine\s*shop|theka|bar|social|hkv|beer|club|pub|brewery)\b/.test(m)) {
    const extraTag = /uber|ola/.test(m) ? '#uber' : /liquor|beer|wine|theka/.test(m) ? '#liquor' : '#party';
    return { bucketId: 'parties', tags: [extraTag, '#delhi', '#upi'], note: merchant || 'Party / Outing' };
  }

  // Essentials & Body Wash
  if (/\b(?:salon|barber|haircut|pharmacy|apollo|medplus|laundry|body\s*wash|nivea|face\s*wash|toiletries)\b/.test(m)) {
    const extraTag = /body\s*wash|nivea|face\s*wash/.test(m) ? '#body-wash' : '#grooming';
    return { bucketId: 'essentials', tags: [extraTag, '#upi'], note: merchant || 'Essentials' };
  }

  // Campus Coffee & Night Mess
  if (/\b(?:night\s*mess|nescafe|canteen|tea|chai|coffee)\b/.test(m)) {
    const extraTag = /night\s*mess/.test(m) ? '#night-mess' : /nescafe/.test(m) ? '#nescafe' : '#campus';
    return { bucketId: 'campus', tags: [extraTag, '#campus', '#upi'], note: merchant || 'Campus' };
  }

  // SDA Market & Delivery
  if (/\b(?:sda|momos?|swiggy|zomato|blinkit|zepto)\b/.test(m)) {
    const extraTag = /swiggy/.test(m) ? '#swiggy' : /zomato/.test(m) ? '#zomato' : /momos?/.test(m) ? '#momos' : '#sda';
    return { bucketId: 'sda', tags: [extraTag, '#food', '#upi'], note: merchant || 'SDA / Delivery' };
  }

  // Books & Growth
  if (/\b(?:books?|bookstore|stationery|coursera|udemy)\b/.test(m)) {
    return { bucketId: 'books', tags: ['#books', '#upi'], note: merchant || 'Books' };
  }

  // Default fallback
  if (amt >= 500) {
    return { bucketId: 'parties', tags: ['#delhi', '#upi'], note: merchant || 'UPI Spend' };
  }
  return { bucketId: 'campus', tags: ['#campus', '#upi'], note: merchant || 'UPI Spend' };
}

function shouldSkipSMS(text) {
  const lower = text.toLowerCase();

  // OTP / verification codes
  if (/\botp\b/.test(lower) || /one[\s-]?time[\s-]?password/.test(lower) || /verification code/.test(lower)) {
    return true;
  }

  // Failed / declined / reversed transactions
  if (/\b(?:failed|declined|unsuccessful|could not be processed|reversed)\b/.test(lower)) {
    return true;
  }

  const hasDebitVerb = /\b(?:debited|withdrawn|spent|paid|sent)\b/.test(lower);

  // Explicit credits to user's own account / refunds / deposits
  if (
    /credited to your/.test(lower) ||
    /has been credited/.test(lower) ||
    /received\s*(?:rs\.?|inr|₹)/.test(lower) ||
    /\bdeposited\b/.test(lower) ||
    /\brefund\b/.test(lower) ||
    (!hasDebitVerb && /\bcredited\b/.test(lower))
  ) {
    return true;
  }

  // Pure balance enquiries
  if (!hasDebitVerb && /(?:avl\.?\s*bal|available\s*balance|balance\s*enquiry)/.test(lower)) {
    return true;
  }

  // Must actually represent a debit/spend
  if (!hasDebitVerb) {
    return true;
  }

  return false;
}

function detectBank(text) {
  const lower = text.toLowerCase();
  if (/\bsbi\b|state\s*bank/.test(lower)) return 'SBI';
  if (/\bicici\b/.test(lower)) return 'ICICI';
  if (/\bhdfc\b/.test(lower)) return 'HDFC';
  if (/\baxis\b/.test(lower)) return 'AXIS';
  if (/\bkotak\b/.test(lower)) return 'KOTAK';
  return 'UPI';
}

function extractAmount(text) {
  // Prefer amount right next to debited/paid/spent/sent or Rs/INR/₹
  const patterns = [
    /(?:debited\s+(?:by|for|with)|paid|spent|sent)\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:is\s+)?(?:debited|has\s+been\s+debited|paid|spent|sent)/i,
    /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const val = Number(m[1].replace(/,/g, ''));
      if (Number.isFinite(val) && val > 0) return Math.round(val);
    }
  }
  return 0;
}

function extractUpiRef(text) {
  const patterns = [
    /\b(?:upi\s*ref(?:\s*no)?|ref\s*no|refno|utr|rrn|upi)\s*[:#-]?\s*([0-9]{9,18})\b/i,
    /\bref\s*[:#-]?\s*([0-9]{9,18})\b/i,
    /\bupi\/[^/]+\/([0-9]{9,18})\b/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return m[1];
  }
  return null;
}

function extractMerchant(text) {
  // 1) ICICI semicolon format: "... on 24-Dec-26; SDA MOMOS credited."
  let m = text.match(/;\s*([^.;]+?)\s+credited\b/i);
  if (m) return cleanMerchant(m[1]);

  // 2) SBI "trf to <merchant> Refno ..."
  m = text.match(/\btrf\s+to\s+(.+?)(?=\s+(?:refno|ref\s*no|ref\b|on\s+\d|if\s+not|\.\s*if|$))/i);
  if (m) return cleanMerchant(m[1]);

  // 3) "Info: UPI/<merchant>/<ref>"
  m = text.match(/\binfo\s*:\s*upi\/([^/\s.;][^/.;]*?)(?:\/\d+|\.|;|$)/i);
  if (m) return cleanMerchant(m[1]);

  // 4) "towards UPI/<merchant>/<ref>" or "towards <merchant>"
  m = text.match(/\btowards\s+(.+?)(?=\s+(?:ref\b|upi\b|on\s+\d|-sbi|-icici|\.|;|$))/i);
  if (m) return cleanMerchant(m[1]);

  // 5) "to VPA <vpa>" or "to <merchant> on <date>"
  m = text.match(/\bto\s+vpa\s+([^\s();,]+)/i);
  if (m) return cleanMerchant(m[1]);

  m = text.match(/\bto\s+(.+?)(?=\s+(?:on\s+\d|ref\b|upi\s*ref|via\s+upi|\.|;|$))/i);
  if (m) return cleanMerchant(m[1]);

  return 'UPI Payment';
}

function splitSMSBlocks(rawText) {
  const normalized = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const hasPrefixedLines = lines.some((l) => /^\s*\d{4}-\d{2}-\d{2}\s*\|/.test(l));

  if (hasPrefixedLines) {
    return lines.map((l) => l.trim()).filter(Boolean);
  }

  // Blank-line separated blocks; if a block contains multiple standalone SMS lines, split them too
  const blocks = normalized.split(/\n\s*\n+/).map((b) => b.trim()).filter(Boolean);
  const result = [];
  for (const block of blocks) {
    const sublines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const allLookLikeSMS =
      sublines.length > 1 &&
      sublines.every((l) => /(?:rs\.?|inr|₹|otp|credited|debited|paid)/i.test(l));
    if (allLookLikeSMS) {
      result.push(...sublines);
    } else {
      result.push(sublines.join(' '));
    }
  }
  return result;
}

export function parseBankSMSText(rawText, refDate = new Date(), savedPayees = []) {
  const fallbackISO = todayISO(refDate);
  const blocks = splitSMSBlocks(rawText);
  const results = [];

  blocks.forEach((rawBlock, idx) => {
    let explicitDate = null;
    let body = rawBlock;
    const prefixMatch = rawBlock.match(/^(\d{4}-\d{2}-\d{2})\s*\|\s*(.+)$/);
    if (prefixMatch) {
      explicitDate = prefixMatch[1];
      body = prefixMatch[2].trim();
    }

    if (!body || shouldSkipSMS(body)) return;

    const amount = extractAmount(body);
    if (!amount || amount <= 0) return;

    const bank = detectBank(body);
    const date = explicitDate || parseFlexibleDate(body, fallbackISO);
    const merchant = extractMerchant(body);
    const upiRef = extractUpiRef(body);
    const classification = classifyIITDMerchant(merchant, amount, savedPayees, body);

    results.push({
      id: makeParsedId(idx),
      amount,
      date,
      bank,
      merchant,
      upiRef,
      raw: rawBlock,
      source: 'upi-sms',
      ...classification,
    });
  });

  return results;
}

export function parseExpenseSMS(rawText, refDate = new Date()) {
  const items = parseBankSMSText(rawText, refDate, []);
  if (!items.length) return null;
  const first = items[0];
  const timestamp = refDate instanceof Date
    ? refDate.getTime()
    : (Number.isFinite(Number(refDate)) ? Number(refDate) : (Date.parse(String(refDate || '')) || Date.now()));
  return {
    amount: first.amount,
    refId: first.upiRef || null,
    upiRef: first.upiRef || null,
    merchantHint: first.merchant || 'UPI Payment',
    bank: first.bank || 'UPI',
    date: first.date,
    bucketId: first.bucketId,
    timestamp,
    raw: first.raw,
  };
}

export function matchSmsToPendingPayment(
  parsedSms,
  pendingPayment,
  { nowMs = Date.now(), ttlMs = 20 * 60 * 1000 } = {}
) {
  if (!parsedSms || !Number.isFinite(Number(parsedSms.amount)) || Number(parsedSms.amount) <= 0) {
    return { matched: false, reason: 'invalid_sms' };
  }
  if (!pendingPayment || typeof pendingPayment !== 'object') {
    return { matched: false, reason: 'no_pending' };
  }
  if (pendingPayment.status === 'expired' || pendingPayment.status === 'matched') {
    return { matched: false, reason: 'expired' };
  }
  const createdMs = Number(pendingPayment.createdAt);
  if (!Number.isFinite(createdMs) || createdMs <= 0) {
    return { matched: false, reason: 'expired' };
  }
  const checkTs = Number.isFinite(Number(parsedSms.timestamp)) && Number(parsedSms.timestamp) > 0
    ? Number(parsedSms.timestamp)
    : nowMs;
  const effectiveTtl = Number.isFinite(Number(pendingPayment.ttlMs)) && Number(pendingPayment.ttlMs) > 0
    ? Number(pendingPayment.ttlMs)
    : ttlMs;
  const elapsed = checkTs - createdMs;
  if (elapsed < -60000 || elapsed > effectiveTtl) {
    return { matched: false, reason: 'expired' };
  }

  return {
    matched: true,
    reason: 'pending_intent',
    storeId: pendingPayment.storeId || null,
    storeName: pendingPayment.storeName || pendingPayment.payeeName || 'Campus Store',
    category: pendingPayment.category || pendingPayment.bucketId || 'campus',
    tags: Array.isArray(pendingPayment.tags) ? [...pendingPayment.tags] : [],
    app: pendingPayment.app || 'GPay',
  };
}

function parseCSVLine(line) {
  const cols = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

function parseNumericCell(val) {
  if (!val) return 0;
  const cleaned = String(val).replace(/[₹,\s]/g, '').replace(/^(?:rs\.?|inr)/i, '');
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

export function parseStatementCSV(csvText, refDate = new Date(), savedPayees = []) {
  const fallbackISO = todayISO(refDate);
  const rawLines = String(csvText || '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (rawLines.length < 2) return [];

  // Find header row (handles SBI/ICICI bank exports with metadata lines at top)
  let headerIdx = -1;
  let headers = [];
  for (let i = 0; i < Math.min(rawLines.length, 20); i += 1) {
    const cols = parseCSVLine(rawLines[i]).map((c) => c.toLowerCase());
    const hasDate = cols.some((c) => /date/.test(c));
    const hasDesc = cols.some((c) => /(?:narration|description|particular|merchant|detail|remark)/.test(c));
    const hasAmt = cols.some((c) => /(?:debit|withdrawal|paid|amount)/.test(c));
    if (hasDate && (hasDesc || hasAmt)) {
      headerIdx = i;
      headers = cols;
      break;
    }
  }
  if (headerIdx === -1) return [];

  const dateIdx = headers.findIndex((h) => /(?:txn|transaction|value)?\s*date/.test(h));
  const descIdx = headers.findIndex((h) => /(?:narration|description|particular|merchant|detail|remark)/.test(h));
  const debitIdx = headers.findIndex((h) => /(?:debit|withdrawal)/.test(h));
  const creditIdx = headers.findIndex((h) => /(?:credit|deposit)/.test(h));
  const amountIdx = headers.findIndex((h) => /\bamount\b/.test(h));
  const typeIdx = headers.findIndex((h) => /\b(?:type|dr\/cr|cr\/dr)\b/.test(h));
  const refIdx = headers.findIndex((h) => /(?:ref|utr|rrn|chq|transaction\s*id)/.test(h));

  const results = [];
  for (let i = headerIdx + 1; i < rawLines.length; i += 1) {
    const cols = parseCSVLine(rawLines[i]);
    if (cols.length < 2) continue;

    const rawDesc = descIdx >= 0 ? cols[descIdx] || '' : '';
    const rawDate = dateIdx >= 0 ? cols[dateIdx] || '' : '';
    const rawRef = refIdx >= 0 ? cols[refIdx] || '' : '';
    const rawType = typeIdx >= 0 ? (cols[typeIdx] || '').toLowerCase() : '';

    // Skip totals/blank date rows
    if (!rawDate || /total|opening balance|closing balance/i.test(rawDesc + rawDate)) continue;

    let amount = 0;
    if (debitIdx >= 0) {
      const debitVal = parseNumericCell(cols[debitIdx]);
      const creditVal = creditIdx >= 0 ? parseNumericCell(cols[creditIdx]) : 0;
      if (debitVal <= 0 || (debitVal <= 0 && creditVal > 0)) continue;
      amount = debitVal;
    } else if (amountIdx >= 0) {
      const rawAmt = cols[amountIdx] || '';
      if (rawType && /\b(?:credit|cr|received|refund)\b/.test(rawType)) continue;
      if (!rawType && /\bcr\b/i.test(rawAmt)) continue;
      amount = parseNumericCell(rawAmt);
    }
    if (amount <= 0) continue;

    const date = parseFlexibleDate(rawDate, fallbackISO);
    const merchant = cleanMerchant(rawDesc || 'UPI Statement Entry');
    const upiRef = extractUpiRef(rawDesc) || (rawRef && /^[0-9]{9,18}$/.test(rawRef.replace(/\D/g, '')) && rawRef.replace(/\D/g, '').length >= 9 ? rawRef.replace(/\D/g, '') : null);
    const bank = detectBank(`${csvText.slice(0, 120)} ${rawDesc}`);
    const classification = classifyIITDMerchant(merchant, amount, savedPayees, rawDesc);

    results.push({
      id: makeParsedId(i),
      amount,
      date,
      bank,
      merchant,
      upiRef,
      raw: rawLines[i],
      source: 'upi-csv',
      ...classification,
    });
  }

  return results;
}

export function deduplicateParsed(parsedList, existingTxs = []) {
  const existingRefs = new Set();
  const seenTxs = [];

  for (const tx of existingTxs || []) {
    if (tx?.upiRef) existingRefs.add(String(tx.upiRef).trim().toLowerCase());
    if (tx?.amount && tx?.date) {
      seenTxs.push({ amount: Math.round(Number(tx.amount)), date: tx.date });
    }
  }

  return (Array.isArray(parsedList) ? parsedList : []).map((item) => {
    const refKey = item?.upiRef ? String(item.upiRef).trim().toLowerCase() : null;
    let isDuplicate = false;
    let dupReason = null;

    if (refKey && existingRefs.has(refKey)) {
      isDuplicate = true;
      dupReason = 'UPI Ref match';
    } else if (item?.amount && item?.date) {
      const amt = Math.round(Number(item.amount));
      const matched = seenTxs.some(
        (ex) => ex.amount === amt && daysBetweenISO(ex.date, item.date) <= 1
      );
      if (matched) {
        isDuplicate = true;
        dupReason = 'Same ₹ & date';
      }
    }

    if (!isDuplicate) {
      if (refKey) existingRefs.add(refKey);
      if (item?.amount && item?.date) {
        seenTxs.push({ amount: Math.round(Number(item.amount)), date: item.date });
      }
    }

    return {
      ...item,
      isDuplicate,
      dupReason,
    };
  });
}

const VALID_KEYPAD_SECTIONS = new Set([
  'nightmess',
  'nescafe',
  'sda',
  'commute',
  'parties',
  'essentials',
  'subs',
]);

const VALID_PAY_APPS = new Set(['gpay', 'phonepe', 'paytm']);

export function parseDeepLinkParams(searchString, refDate = new Date(), savedPayees = []) {
  if (!searchString || typeof searchString !== 'string') return null;
  const query = searchString.startsWith('?') ? searchString.slice(1) : searchString;
  if (!query.trim()) return null;

  const params = new URLSearchParams(query);
  const auto = params.get('auto') === '1' || params.get('auto') === 'true';
  const unsorted = params.get('unsorted') === '1' || params.get('unsorted') === 'true';

  const addRaw = params.get('add');
  if (addRaw !== null && addRaw.trim() !== '') {
    const amount = Math.round(Number(addRaw));
    if (!Number.isFinite(amount) || amount <= 0) return null;

    const rawBucket = (params.get('bucket') || '').trim().toLowerCase();
    const bucketId = BUCKET_MAP[rawBucket] ? rawBucket : 'campus';
    const rawNote = (params.get('note') || '').trim();
    const note = rawNote || (unsorted ? 'Quick Dump' : BUCKET_MAP[bucketId].shortName);
    const tagsRaw = params.get('tags') || '';
    const tags = tagsRaw
      .split(',')
      .map((t) => normalizeTag(t))
      .filter(Boolean);

    return {
      kind: 'add',
      amount,
      bucketId,
      note,
      tags,
      auto,
      unsorted,
      date: todayISO(refDate),
      source: 'deeplink',
    };
  }

  const focusRaw = (params.get('focus') || '').trim().toLowerCase();
  const quickFlag = params.get('quick') === '1' || params.get('quick') === 'true';
  if (focusRaw === 'pad' || quickFlag) {
    const rawSection = (params.get('section') || '').trim().toLowerCase();
    const section = VALID_KEYPAD_SECTIONS.has(rawSection) ? rawSection : null;
    const rawAmt = Math.round(Number(params.get('amount') || 0));
    const amount = Number.isFinite(rawAmt) && rawAmt > 0 ? rawAmt : 0;
    return {
      kind: 'focus-pad',
      section,
      unsorted,
      amount,
    };
  }

  const scanFlag = params.get('scan') === '1' || params.get('scan') === 'true';
  if (scanFlag) {
    const rawApp = (params.get('app') || '').trim().toLowerCase();
    const app = VALID_PAY_APPS.has(rawApp) ? rawApp : null;
    return {
      kind: 'scan-pay',
      app,
    };
  }

  const sms = params.get('sms');
  if (sms && sms.trim()) {
    const items = parseBankSMSText(sms, refDate, savedPayees);
    return {
      kind: 'sms',
      sms: sms.trim(),
      auto,
      items,
    };
  }

  return null;
}
