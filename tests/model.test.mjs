import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BUCKETS,
  BUCKET_MAP,
  CAMPUS_IDS,
  DISCRETIONARY_IDS,
  KEYPAD_SECTIONS,
  QUICK_PRESETS,
  RING_FENCE_IDS,
  SMART_TAGS,
  addParentAskItem,
  addSubscription,
  addTransaction,
  addTransactionRefund,
  cancelPendingPayment,
  computeMonthMetrics,
  confirmPendingPayment,
  createEmptyState,
  createSampleState,
  cycleParentAskStatus,
  deleteParentAskItem,
  deleteSavedPayee,
  deleteSubscription,
  deleteTransaction,
  deleteTransactionRefund,
  ensureMonth,
  formatINR,
  formatMonthLabel,
  formatParentsWhatsAppList,
  getBucketCaps,
  getNetAmount,
  getRefundedTotal,
  getRingFenceTotal,
  getWeekBounds,
  getWeeklyCampusTarget,
  logSubscriptionExpense,
  logYuluRide,
  mergeStates,
  monthKeyFromDate,
  nextMonthKey,
  normalizeTag,
  performMonthEndRollover,
  prevMonthKey,
  setPendingPayment,
  shouldAutoClearPendingForSms,
  sortTransaction,
  todayISO,
  toggleInvestingStep,
  toggleRingFence,
  topUpYuluWallet,
  updateTransaction,
  upsertSavedPayee,
  upsertStore,
  deleteStore,
  recordStoreTap,
  loadCampusPreset,
  isPendingPaymentActive,
  createPendingStoreIntent,
  ingestExpenseSmsWithPendingMatch,
  PENDING_PAYMENT_TTL_MS,
  validateAndNormalizeState,
} from '../src/model.js';

import {
  DEFAULT_CAMPUS_ID,
  CAMPUS_PRESETS,
  listCampusPresets,
  getCampusPreset,
  buildPresetStores,
} from '../src/campus_presets.js';

import {
  STORAGE_KEY,
  exportStateJSON,
  parseImportedJSON,
} from '../src/storage.js';

import {
  DEFAULT_SYNC_FILE,
  DEFAULT_SYNC_REPO,
  SYNC_CFG_KEY,
  buildDevicePairURL,
  decodeBase64UTF8,
  encodeBase64UTF8,
  parseDevicePairParams,
  pullRemoteState,
  pushRemoteState,
  syncNow,
} from '../src/cloud_sync.js';

import {
  generateQRMatrix,
  renderQRSVG,
} from '../src/qr.js';

import {
  buildUpiPaymentURL,
  buildStoreHandoffURL,
  buildPayeeQRPayload,
  hasSignedQrParam,
  findSavedPayeeByQR,
  formatPayeeBadge,
  guessBucketFromQR,
  parseUpiQRString,
} from '../src/upi_pay.js';

import {
  decodeQRImageData,
} from '../src/qr_decode.js';

import {
  SAMPLE_UPI_SMS,
  classifyIITDMerchant,
  deduplicateParsed,
  parseBankSMSText,
  parseExpenseSMS,
  matchSmsToPendingPayment,
  parseDeepLinkParams,
  parseStatementCSV,
} from '../src/upi_parser.js';

import {
  WIDGET_MENU_BUCKETS,
  WIDGET_PRESETS,
  buildFocusPadUrl,
  buildQuickAddUrl,
  buildScanPayUrl,
  generateScriptableWidgetCode,
} from '../src/widget_kit.js';

const sumValues = (obj) => Object.values(obj).reduce((a, b) => a + b, 0);

test('10 IITD buckets, ID groups, keypad sections, presets, and tags match v2 spec', () => {
  assert.equal(BUCKETS.length, 10);
  assert.equal(Object.keys(BUCKET_MAP).length, 10);
  assert.deepEqual(RING_FENCE_IDS, ['protein', 'wishlist', 'buffer']);
  assert.deepEqual(CAMPUS_IDS, ['campus', 'sda', 'commute', 'essentials', 'subscriptions', 'books']);
  assert.deepEqual(DISCRETIONARY_IDS, ['parties', 'campus', 'sda', 'commute', 'essentials', 'subscriptions', 'books']);
  assert.equal(KEYPAD_SECTIONS.length, 7);
  assert.equal(KEYPAD_SECTIONS[0].id, 'nightmess');
  assert.equal(KEYPAD_SECTIONS[0].mode, 'brackets');
  const commuteItems = KEYPAD_SECTIONS.find((s) => s.id === 'commute').items;
  assert.equal(commuteItems.find((i) => i.yuluTopUp === 500)?.amount, 500);
  assert.equal(commuteItems.find((i) => i.yuluRide === 20)?.amount, 20);
  assert.equal(QUICK_PRESETS.length, 9);
  for (const tag of ['#sda', '#momos', '#swiggy', '#auto', '#yulu', '#patties', '#sandwich', '#sweet-corn', '#body-wash', '#subscription', '#upi']) {
    assert.ok(SMART_TAGS.includes(tag), `missing smart tag ${tag}`);
  }
  assert.equal(STORAGE_KEY, 'money_os_iitd_v1');
});

test('15k and 20k exact bucket caps, ring-fence totals, and weekly campus targets', () => {
  const c15 = getBucketCaps(15000);
  assert.deepEqual(c15, {
    protein: 3800,
    wishlist: 1800,
    buffer: 1000,
    campus: 1800,
    sda: 1200,
    parties: 3400,
    commute: 600,
    essentials: 600,
    subscriptions: 400,
    books: 400,
  });
  assert.equal(sumValues(c15), 15000);
  assert.equal(getRingFenceTotal(c15), 6600);
  assert.equal(getWeeklyCampusTarget(15000, c15), 1100);

  const c20 = getBucketCaps(20000);
  assert.deepEqual(c20, {
    protein: 4200,
    wishlist: 3000,
    buffer: 2000,
    campus: 2000,
    sda: 1600,
    parties: 5000,
    commute: 700,
    essentials: 600,
    subscriptions: 500,
    books: 400,
  });
  assert.equal(sumValues(c20), 20000);
  assert.equal(getRingFenceTotal(c20), 9200);
  assert.equal(getWeeklyCampusTarget(20000, c20), 1200);
});

test('parentsCoverProtein reallocates 60% to wishlist and 40% to buffer strictly', () => {
  const p15 = getBucketCaps(15000, { parentsCoverProtein: true });
  assert.equal(p15.protein, 0);
  assert.equal(p15.wishlist, 1800 + 2280); // 4080
  assert.equal(p15.buffer, 1000 + 1520); // 2520
  assert.equal(getRingFenceTotal(p15), 6600);
  assert.equal(sumValues(p15), 15000);

  const p20 = getBucketCaps(20000, { parentsCoverProtein: true });
  assert.equal(p20.protein, 0);
  assert.equal(p20.wishlist, 3000 + 2520); // 5520
  assert.equal(p20.buffer, 2000 + 1680); // 3680
  assert.equal(getRingFenceTotal(p20), 9200);
  assert.equal(sumValues(p20), 20000);

  // Odd custom allowance rounding remainder lands in wishlist
  const baseCustom = getBucketCaps(17333);
  const pCustom = getBucketCaps(17333, { parentsCoverProtein: true });
  assert.equal(pCustom.protein, 0);
  assert.equal(sumValues(pCustom), 17333);
  assert.equal(getRingFenceTotal(pCustom), getRingFenceTotal(baseCustom));
});

test('custom allowance scaling strictly sums to Math.round(allowance)', () => {
  for (const allowance of [12500, 18000, 25000, 999, 1000, 17333]) {
    const caps = getBucketCaps(allowance);
    assert.equal(sumValues(caps), Math.round(allowance), `sum mismatch for ${allowance}`);
    for (const b of BUCKETS) {
      assert.ok(caps[b.id] >= 0, `negative cap for ${b.id} at ${allowance}`);
    }
    const campusSum = CAMPUS_IDS.reduce((s, id) => s + caps[id], 0);
    assert.equal(getWeeklyCampusTarget(allowance, caps), Math.round(campusSum / 4.33 / 10) * 10);
  }
  assert.equal(sumValues(getBucketCaps(0)), 0);
});

test('formatINR, date helpers, and normalizeTag work in local time without drift', () => {
  assert.equal(formatINR(15000), '₹15,000');
  assert.equal(formatINR(125000), '₹1,25,000');
  assert.equal(formatINR(-250), '-₹250');
  assert.equal(formatINR(0), '₹0');
  assert.equal(formatINR(-0.2), '₹0');

  const ref = new Date(2026, 11, 24);
  assert.equal(todayISO(ref), '2026-12-24');
  assert.equal(monthKeyFromDate('2026-12-24'), '2026-12');
  assert.equal(nextMonthKey('2026-12'), '2027-01');
  assert.equal(prevMonthKey('2026-01'), '2025-12');
  assert.equal(formatMonthLabel('2026-12'), 'Dec 2026');

  const bounds = getWeekBounds(ref);
  assert.equal(bounds.start, '2026-12-21');
  assert.equal(bounds.end, '2026-12-27');
  assert.equal(bounds.days.length, 7);

  assert.equal(normalizeTag('  Night Mess! '), '#night-mess');
  assert.equal(normalizeTag('##Split Uber'), '#split-uber');
  assert.equal(normalizeTag('   '), '');
});

test('toggleRingFence respects parentsCoverProtein and reverses exact credited amounts', () => {
  const ref = new Date(2026, 11, 10);
  let state = { ...createEmptyState(20000, ref), parentsCoverProtein: true };
  state = ensureMonth(state, '2026-12');

  state = toggleRingFence(state, '2026-12', 'wishlist');
  assert.equal(state.wishlistPool, 5520);
  assert.equal(state.ringFence['2026-12'].credited.wishlist, 5520);

  state = toggleRingFence(state, '2026-12', 'buffer');
  assert.equal(state.bufferBalance, 3680);
  assert.equal(state.ringFence['2026-12'].credited.buffer, 3680);

  // Switch off parentsCoverProtein & allowance -> reversal STILL uses exact credited 5520
  state = { ...state, parentsCoverProtein: false, allowance: 15000 };
  state = toggleRingFence(state, '2026-12', 'wishlist');
  assert.equal(state.wishlistPool, 0);
  assert.equal(state.ringFence['2026-12'].credited.wishlist, 0);

  // Clamps >= 0 if balance was spent
  state = { ...state, bufferBalance: 500 };
  state = toggleRingFence(state, '2026-12', 'buffer');
  assert.equal(state.bufferBalance, 0);
});

test('Yulu wallet top-up logs commute expense while ride decrements balance without double-counting', () => {
  const ref = new Date(2026, 11, 24);
  let state = createEmptyState(20000, ref);
  assert.equal(state.yuluWallet.balance, 0);

  state = topUpYuluWallet(state, 500, '2026-12-20');
  assert.equal(state.yuluWallet.balance, 500);
  assert.equal(state.yuluWallet.lastTopUp, '2026-12-20');
  assert.equal(state.transactions.length, 1);
  assert.equal(state.transactions[0].bucketId, 'commute');
  assert.equal(state.transactions[0].amount, 500);
  assert.ok(state.transactions[0].tags.includes('#yulu'));

  // Riding Yulu twice MUST NOT create any extra transactions!
  state = logYuluRide(state, 20);
  state = logYuluRide(state, 35);
  assert.equal(state.yuluWallet.balance, 445);
  assert.equal(state.yuluWallet.ridesLogged, 2);
  assert.equal(state.transactions.length, 1);

  // Clamps >= 0 on overdraft ride
  state = logYuluRide(state, 1000);
  assert.equal(state.yuluWallet.balance, 0);
  assert.equal(state.yuluWallet.ridesLogged, 3);
});

test('Subscriptions CRUD and logSubscriptionExpense mark month and record tx', () => {
  const ref = new Date(2026, 11, 24);
  let state = createEmptyState(20000, ref);
  state = addSubscription(state, { id: 'sub-1', name: 'Spotify Student', amount: 59, billingDay: 5 });
  state = addSubscription(state, { id: 'sub-2', name: 'iCloud+ 50GB', amount: 75, billingDay: 12 });
  assert.equal(state.subscriptions.length, 2);

  state = logSubscriptionExpense(state, 'sub-1', '2026-12-05');
  assert.equal(state.transactions.length, 1);
  assert.equal(state.transactions[0].bucketId, 'subscriptions');
  assert.equal(state.transactions[0].amount, 59);
  assert.equal(state.subscriptions.find((s) => s.id === 'sub-1').lastLoggedMonth, '2026-12');

  const m = computeMonthMetrics(state, '2026-12', ref);
  assert.equal(m.subscriptionsMonthlyTotal, 134);

  state = deleteSubscription(state, 'sub-2');
  assert.equal(state.subscriptions.length, 1);
});

test('Ask Parents CRUD, status cycle, and WhatsApp formatter work cleanly', () => {
  let state = createEmptyState(20000, new Date(2026, 11, 24));
  state = addParentAskItem(state, { id: 'p1', name: 'Whey 1kg', category: 'Nutrition', estCost: 2200, note: 'Chocolate' });
  state = addParentAskItem(state, { id: 'p2', name: 'Textbooks', category: 'Academics', estCost: 1100, status: 'requested' });
  assert.equal(state.parentAskItems.length, 2);

  const wa = formatParentsWhatsAppList(state.parentAskItems);
  assert.match(wa, /Whey 1kg/);
  assert.match(wa, /₹2,200/);
  assert.doesNotMatch(wa, /Textbooks/); // requested, not to-ask
  assert.match(wa, /Total approx: ₹2,200/);

  state = cycleParentAskStatus(state, 'p1');
  assert.equal(state.parentAskItems[0].status, 'requested');
  state = cycleParentAskStatus(state, 'p1');
  assert.equal(state.parentAskItems[0].status, 'got');
  state = cycleParentAskStatus(state, 'p1');
  assert.equal(state.parentAskItems[0].status, 'to-ask');

  assert.match(formatParentsWhatsAppList([]), /Nothing pending/i);

  state = deleteParentAskItem(state, 'p2');
  assert.equal(state.parentAskItems.length, 1);
});

test('CRUD transactions, computeMonthMetrics, and Dec -> Jan rollover across all 7 discretionary buckets', () => {
  const ref = new Date(2026, 11, 31);
  let state = createEmptyState(15000, ref);
  state = toggleRingFence(state, '2026-12', 'wishlist');
  state = addTransaction(state, { id: 't1', date: '2026-12-20', amount: 2400, bucketId: 'parties', note: 'NYE', upiRef: '123456789012', source: 'upi-sms' });
  state = addTransaction(state, { id: 't2', date: '2026-12-10', amount: 2000, bucketId: 'campus', note: 'Over cap' }); // over 1800
  state = addTransaction(state, { id: 't3', date: '2026-12-15', amount: 200, bucketId: 'sda', note: 'Momos' });
  state = updateTransaction(state, 't3', { amount: 250 });

  assert.equal(state.transactions.find((t) => t.id === 't1').upiRef, '123456789012');
  assert.equal(state.transactions.find((t) => t.id === 't1').source, 'upi-sms');

  const m = computeMonthMetrics(state, '2026-12', ref);
  assert.equal(m.discretionaryCap, 8400);
  // parties: 3400-2400=1000, campus: max(0,1800-2000)=0, sda: 1200-250=950, commute: 600, essentials: 600, subs: 400, books: 400
  assert.equal(m.rolloverEligible, 3950);

  const { state: rolled, rolloverAmount, breakdown } = performMonthEndRollover(state, '2026-12', ref);
  assert.equal(rolloverAmount, 3950);
  assert.deepEqual(breakdown, {
    parties: 1000,
    campus: 0,
    sda: 950,
    commute: 600,
    essentials: 600,
    subscriptions: 400,
    books: 400,
  });
  assert.equal(rolled.wishlistPool, 1800 + 3950);
  assert.equal(rolled.activeMonth, '2027-01');
  assert.equal(rolled.ringFence['2027-01'].wishlist, false);

  const afterDel = deleteTransaction(state, 't2');
  assert.equal(afterDel.transactions.length, 2);
});

test('createSampleState uses all v2 buckets, parentsCoverProtein=true, and stays backward-compatible', () => {
  const ref = new Date(2026, 11, 24);
  const sample = createSampleState(ref);
  assert.equal(sample.isSampleData, true);
  assert.equal(sample.parentsCoverProtein, true);
  assert.equal(sample.yuluWallet.balance, 340);
  assert.equal(sample.yuluWallet.ridesLogged, 8);
  assert.equal(sample.subscriptions.length, 3);
  assert.equal(sample.parentAskItems.length, 5);
  assert.equal(sample.ringFence['2026-12'].credited.wishlist, 5520);
  assert.equal(sample.ringFence['2026-12'].credited.buffer, 3680);

  const m = computeMonthMetrics(sample, '2026-12', ref);
  assert.ok(m.discretionaryRemaining > 0);
  assert.ok(m.parentAskSavingsTotal > 0);
  assert.equal(m.yuluBalance, 340);
  assert.equal(m.subscriptionsMonthlyTotal, 59 + 75 + 149);

  // Day-1 safety
  const day1 = createSampleState(new Date(2027, 0, 1));
  for (const tx of day1.transactions) assert.equal(tx.date, '2027-01-01');

  // Round-trip + v1 backup compat
  const rt = parseImportedJSON(exportStateJSON(sample));
  assert.equal(rt.parentsCoverProtein, true);
  assert.equal(rt.subscriptions.length, 3);
  assert.equal(rt.parentAskItems.length, 5);

  const v1 = validateAndNormalizeState({
    version: 1,
    allowance: 15000,
    transactions: [{ amount: 120, bucketId: 'campus', date: '2026-12-01', note: 'Old tx' }],
  });
  assert.equal(v1.parentsCoverProtein, false);
  assert.equal(v1.yuluWallet.balance, 0);
  assert.deepEqual(v1.subscriptions, []);
  assert.deepEqual(v1.parentAskItems, []);
  assert.equal(v1.transactions[0].source, 'manual');
  assert.equal(v1.transactions[0].upiRef, null);
});

test('UPI parser handles 4 SBI formats, 4 ICICI formats, and strictly skips OTP/credit/failed/balance', () => {
  const ref = new Date(2026, 11, 24);
  const sbiSamples = [
    'Dear UPI user A/C X1234 debited by 170.00 on date 24Dec26 trf to Night Mess Refno 635812345678. If not u? call 1800111109. -SBI',
    'Your A/C XXXXX123456 debited by Rs.250.00 on 24/12/26 towards UPI/UBER INDIA/635898765432 -SBI',
    'Rs 20.00 debited from a/c **1234 on 24-12-2026 to VPA nescafe@ybl (Ref No 435811223344). -SBI',
    'Dear SBI Customer, INR 1,650.00 debited from A/c XX4321 on 23Dec26 via UPI Ref 635700112233 to SOCIAL HKV.',
  ].join('\n\n');

  const sbiParsed = parseBankSMSText(sbiSamples, ref);
  assert.equal(sbiParsed.length, 4);
  assert.deepEqual(sbiParsed.map((x) => x.bank), ['SBI', 'SBI', 'SBI', 'SBI']);
  assert.deepEqual(sbiParsed.map((x) => x.amount), [170, 250, 20, 1650]);
  assert.deepEqual(sbiParsed.map((x) => x.bucketId), ['campus', 'parties', 'campus', 'parties']);
  assert.equal(sbiParsed[0].date, '2026-12-24');
  assert.equal(sbiParsed[0].upiRef, '635812345678');
  assert.equal(sbiParsed[3].date, '2026-12-23');

  const iciciSamples = [
    'ICICI Bank Acct XX567 debited for Rs 120.00 on 24-Dec-26; SDA MOMOS credited. UPI:635855443322. Call 18002662 for dispute.',
    'Dear Customer, Rs.500.00 is debited from your ICICI Bank Account XX890 on 23/12/2026 towards YULU BIKES. Ref:635744556677',
    'ICICI Acct XX567 debited with INR 250.00 on 22-Dec-26 Info: UPI/Swiggy/635611223344. Avl Bal Rs 12,340.00.',
    'You have paid Rs 59.00 from ICICI A/c XX567 to SPOTIFY INDIA on 05-12-26. UPI Ref 634099887766.',
  ].join('\n\n');

  const iciciParsed = parseBankSMSText(iciciSamples, ref);
  assert.equal(iciciParsed.length, 4);
  assert.deepEqual(iciciParsed.map((x) => x.bank), ['ICICI', 'ICICI', 'ICICI', 'ICICI']);
  assert.deepEqual(iciciParsed.map((x) => x.amount), [120, 500, 250, 59]);
  assert.deepEqual(iciciParsed.map((x) => x.bucketId), ['sda', 'commute', 'sda', 'subscriptions']);
  assert.equal(iciciParsed[1].yuluTopUp, true);
  assert.equal(iciciParsed[3].date, '2026-12-05');

  // Date-prefixed line override + strict skip list
  const mixed = [
    '2026-12-19 | Your A/C X1234 debited by Rs.70.00 on 24/12/26 towards SDA MOMOS Ref 635100009999 -SBI',
    'Your OTP for transaction of Rs 1,200 is 889911. One time password.',
    'Dear Customer, Rs 10,000.00 credited to your A/c XX567 via UPI.',
    'You have received Rs 400.00 from friend@ybl in your SBI account.',
    'Rs 500.00 deposited in your account XX1234.',
    'Your Avl Bal is Rs 14,500.00 in ICICI Acct XX567.',
    'Your UPI transaction of Rs 300.00 to Zomato failed and will be reversed.',
  ].join('\n');

  const mixedParsed = parseBankSMSText(mixed, ref);
  assert.equal(mixedParsed.length, 1);
  assert.equal(mixedParsed[0].date, '2026-12-19');
  assert.equal(mixedParsed[0].amount, 70);

  // SAMPLE_UPI_SMS constant -> 4 debits (skips 1 OTP + 1 credit)
  const sampleParsed = parseBankSMSText(SAMPLE_UPI_SMS, ref);
  assert.equal(sampleParsed.length, 4);
});

test('UPI parser CSV, merchant classifier, deduplication, and deep-link params', () => {
  const csv = [
    'Account Statement - SBI',
    'Account No,XXXX1234',
    'Txn Date,Narration,Ref No,Debit,Credit',
    '24/12/2026,"UPI/NIGHT MESS, IITD/635812345678",635812345678,170.00,',
    '23/12/2026,"UPI/ALLOWANCE",635700000001,,20000.00',
    '22/12/2026,"UPI/ZOMATO DINING/635699998888",635699998888,"1,250.00",',
    'Total,,,1420.00,20000.00',
  ].join('\n');

  const csvParsed = parseStatementCSV(csv);
  assert.equal(csvParsed.length, 2);
  assert.equal(csvParsed[0].amount, 170);
  assert.equal(csvParsed[0].bucketId, 'campus');
  assert.equal(csvParsed[1].amount, 1250);
  assert.equal(csvParsed[1].bucketId, 'parties');

  // Classifier coverage
  assert.equal(classifyIITDMerchant('Whey Protein MuscleBlaze', 2200).bucketId, 'protein');
  assert.equal(classifyIITDMerchant('Yulu Ride', 20).yuluTopUp, undefined);
  assert.equal(classifyIITDMerchant('Yulu Wallet', 500).yuluTopUp, true);
  assert.equal(classifyIITDMerchant('Blinkit Care Nivea', 250).bucketId, 'essentials');
  assert.equal(classifyIITDMerchant('Bahrisons Books', 450).bucketId, 'books');
  assert.equal(classifyIITDMerchant('ChatGPT OpenAI', 1999).bucketId, 'subscriptions');
  assert.equal(classifyIITDMerchant('Random Merchant', 650).bucketId, 'parties');
  assert.equal(classifyIITDMerchant('Random Merchant', 80).bucketId, 'campus');

  // Deduplication
  const existing = [
    { amount: 170, date: '2026-12-24', upiRef: '635812345678' },
    { amount: 250, date: '2026-12-22', upiRef: null },
  ];
  const candidates = [
    { amount: 170, date: '2026-12-20', upiRef: '635812345678' }, // ref match
    { amount: 250, date: '2026-12-23', upiRef: '999999999999' }, // same ₹ ±1 day
    { amount: 90, date: '2026-12-24', upiRef: '111122223333' }, // fresh
    { amount: 90, date: '2026-12-24', upiRef: '111122223333' }, // intra-batch dup
  ];
  const deduped = deduplicateParsed(candidates, existing);
  assert.equal(deduped[0].isDuplicate, true);
  assert.equal(deduped[0].dupReason, 'UPI Ref match');
  assert.equal(deduped[1].isDuplicate, true);
  assert.equal(deduped[1].dupReason, 'Same ₹ & date');
  assert.equal(deduped[2].isDuplicate, false);
  assert.equal(deduped[3].isDuplicate, true);

  // Deep links
  const ref = new Date(2026, 11, 24);
  const addLink = parseDeepLinkParams('?add=170&bucket=campus&note=Night%20Mess&tags=night-mess,food&auto=1', ref);
  assert.equal(addLink.kind, 'add');
  assert.equal(addLink.amount, 170);
  assert.equal(addLink.bucketId, 'campus');
  assert.deepEqual(addLink.tags, ['#night-mess', '#food']);
  assert.equal(addLink.auto, true);

  const smsParam = encodeURIComponent('Your A/C X1234 debited by Rs.90.00 on 24/12/26 towards SDA MOMOS Ref 635899990000 -SBI');
  const smsLink = parseDeepLinkParams(`?sms=${smsParam}&auto=0`, ref);
  assert.equal(smsLink.kind, 'sms');
  assert.equal(smsLink.auto, false);
  assert.equal(smsLink.items.length, 1);
  assert.equal(smsLink.items[0].bucketId, 'sda');

  assert.equal(parseDeepLinkParams('', ref), null);
  assert.equal(parseDeepLinkParams('?add=-10', ref), null);
});

test('routine-level safeToSpendToday is strictly unaffected by Party Pot and exposes routineSummary', () => {
  const ref = new Date(2026, 11, 24); // Dec 24..31 = 8 days remaining
  let state = createEmptyState(20000, ref);
  // Daily routine cap (CAMPUS_IDS) = 2000+1600+700+600+500+400 = 5800
  const m0 = computeMonthMetrics(state, '2026-12', ref);
  assert.equal(m0.dailyRoutineCap, 5800);
  assert.equal(m0.dailyRoutineRemaining, 5800);
  assert.equal(m0.safeToSpendToday, Math.round(5800 / 8));
  assert.equal(m0.routineSummary.partyRoutine.nightsLeft, 3);
  assert.equal(m0.routineSummary.campusMess.cap, 2000);
  assert.equal(m0.routineSummary.sdaFood.cap, 1600);
  assert.equal(m0.routineSummary.dailyOther.cap, 2200);

  // Spend ₹4,000 from Party Pot -> MUST NOT change safeToSpendToday!
  state = addTransaction(state, { id: 'pty-big', date: '2026-12-24', amount: 4000, bucketId: 'parties', note: 'Big Delhi Night' });
  const m1 = computeMonthMetrics(state, '2026-12', ref);
  assert.equal(m1.safeToSpendToday, m0.safeToSpendToday);
  assert.equal(m1.routineSummary.partyRoutine.remaining, 1000);
  assert.equal(m1.routineSummary.partyRoutine.nightsLeft, 0);
  assert.equal(m1.discretionaryRemaining, 6800);

  // v8 locked daily budget: spending ₹200 today drops safeToSpendToday 1-for-1 while dailyBudgetToday stays locked at 725
  state = addTransaction(state, { id: 'cmp-200', date: '2026-12-24', amount: 200, bucketId: 'campus', note: 'Lunch' });
  const m2 = computeMonthMetrics(state, '2026-12', ref);
  assert.equal(m2.dailyBudgetToday, 725);
  assert.equal(m2.todayRoutineSpent, 200);
  assert.equal(m2.safeToSpendToday, 525);
  assert.equal(m2.overTodayBy, 0);

  // Spending another ₹600 today (₹800 total) clamps safeToSpendToday to 0 with overTodayBy = 75
  state = addTransaction(state, { id: 'cmp-600', date: '2026-12-24', amount: 600, bucketId: 'campus', note: 'Mess tab' });
  const m3 = computeMonthMetrics(state, '2026-12', ref);
  assert.equal(m3.dailyRoutineRemaining, 5000);
  assert.equal(m3.dailyBudgetToday, 725);
  assert.equal(m3.todayRoutineSpent, 800);
  assert.equal(m3.safeToSpendToday, 0);
  assert.equal(m3.overTodayBy, 75);

  // Advancing to 2026-12-25 (7 days remaining) rebalances dailyBudgetToday to Math.round(5000 / 7)
  const nextDay = new Date(2026, 11, 25);
  const m4 = computeMonthMetrics(state, '2026-12', nextDay);
  assert.equal(m4.dailyBudgetToday, Math.round(5000 / 7));
  assert.equal(m4.todayRoutineSpent, 0);
  assert.equal(m4.safeToSpendToday, Math.round(5000 / 7));
  assert.equal(m4.overTodayBy, 0);
});

test('unsorted dump, sortTransaction, unsortedTxs/todayTxs, and toggleInvestingStep', () => {
  const ref = new Date(2026, 11, 24);
  const sample = createSampleState(ref);
  const sm = computeMonthMetrics(sample, '2026-12', ref);
  assert.equal(sm.unsortedTxs.length, 2);
  assert.ok(sm.todayTxs.length >= 2);
  assert.ok(SMART_TAGS.includes('#unsorted'));

  let state = createEmptyState(20000, ref);
  state = addTransaction(state, { id: 'u1', date: '2026-12-24', amount: 135, bucketId: 'campus', note: 'Random ₹135', unsorted: true });
  assert.equal(state.transactions[0].unsorted, true);
  assert.ok(state.transactions[0].tags.includes('#unsorted'));

  state = sortTransaction(state, 'u1', { bucketId: 'sda', note: 'SDA Snacks', tags: ['#sda', '#unsorted'] });
  const sorted = state.transactions.find((t) => t.id === 'u1');
  assert.equal(sorted.unsorted, false);
  assert.equal(sorted.bucketId, 'sda');
  assert.equal(sorted.note, 'SDA Snacks');
  assert.ok(sorted.tags.includes('#sda'));
  assert.ok(!sorted.tags.includes('#unsorted'));

  assert.equal(computeMonthMetrics(state, '2026-12', ref).unsortedTxs.length, 0);

  // Investing starter roadmap checklist
  state = toggleInvestingStep(state, 'cushion');
  assert.equal(state.investingChecklist.cushion, true);
  assert.equal(state.investingChecklist.learnBasics, false);
  state = toggleInvestingStep(state, 'directSip');
  assert.equal(state.investingChecklist.directSip, true);
  state = toggleInvestingStep(state, 'cushion');
  assert.equal(state.investingChecklist.cushion, false);
});

test('mergeStates performs offline CRDT-lite union, honors tombstones, and keeps newer edits', () => {
  const t1 = '2026-12-24T10:00:00.000Z';
  const t2 = '2026-12-24T11:00:00.000Z';
  const t3 = '2026-12-24T12:00:00.000Z';

  const local = validateAndNormalizeState({
    version: 3,
    allowance: 20000,
    isSampleData: false,
    updatedAt: t2,
    deletedIds: [{ id: 'tx-del', deletedAt: t2 }],
    transactions: [
      { id: 'tx-local-only', date: '2026-12-24', amount: 20, bucketId: 'campus', note: 'Nescafe', updatedAt: t1 },
      { id: 'tx-edit', date: '2026-12-23', amount: 150, bucketId: 'sda', note: 'Old note', updatedAt: t1 },
    ],
    wishlistItems: [{ id: 'wl-1', name: 'Shoes', target: 6000, allocated: 1000, updatedAt: t1 }],
  });

  const remote = validateAndNormalizeState({
    version: 3,
    allowance: 15000,
    isSampleData: true,
    updatedAt: t1,
    deletedIds: [],
    transactions: [
      { id: 'tx-remote-only', date: '2026-12-24', amount: 70, bucketId: 'sda', note: 'Momos', updatedAt: t1 },
      { id: 'tx-del', date: '2026-12-22', amount: 200, bucketId: 'campus', note: 'Deleted on local', updatedAt: t1 },
      { id: 'tx-edit', date: '2026-12-23', amount: 180, bucketId: 'sda', note: 'Updated on remote', updatedAt: t3 },
    ],
    wishlistItems: [
      { id: 'wl-1', name: 'Shoes Pro', target: 6500, allocated: 1500, updatedAt: t2 },
      { id: 'wl-2', name: 'Earbuds', target: 12000, allocated: 0, updatedAt: t2 },
    ],
  });

  const merged = mergeStates(local, remote);
  const ids = merged.transactions.map((t) => t.id);
  assert.ok(ids.includes('tx-local-only'));
  assert.ok(ids.includes('tx-remote-only'));
  assert.ok(!ids.includes('tx-del'), 'tombstone must prevent resurrection');
  assert.equal(merged.transactions.find((t) => t.id === 'tx-edit').amount, 180);
  assert.equal(merged.transactions.find((t) => t.id === 'tx-edit').note, 'Updated on remote');
  assert.equal(merged.allowance, 20000); // local top-level updatedAt (t2) > remote (t1)
  assert.equal(merged.isSampleData, false); // real user data wins
  assert.equal(merged.wishlistItems.length, 2);
  assert.equal(merged.wishlistItems.find((w) => w.id === 'wl-1').name, 'Shoes Pro');
});

test('v4 private GitHub repo sync: UTF-8 base64, compact ?pair=, pull/merge/push + 409 retry', async () => {
  assert.equal(SYNC_CFG_KEY, 'money_os_sync_cfg_v1');
  assert.equal(DEFAULT_SYNC_REPO, 'mohnishbansaliitd-projects/money-os-data');
  assert.equal(DEFAULT_SYNC_FILE, 'money-os-state.json');

  // UTF-8 safe base64 with ₹ and emojis
  const utf8Sample = '{"note":"Nescafe ☕ ₹20 + Party 🎉 ₹1,500"}';
  assert.equal(decodeBase64UTF8(encodeBase64UTF8(utf8Sample)), utf8Sample);

  const secretToken = 'github_pat_TEST_SECRET_TOKEN_123456';
  const cfg = { provider: 'repo', repo: DEFAULT_SYNC_REPO, file: DEFAULT_SYNC_FILE, token: secretToken };

  // Compact { r, t } ?pair= URL round-trip + legacy { repo, token } support
  const url = buildDevicePairURL('https://mohnishbansaliitd-projects.github.io/money-os/?old=1#top', cfg);
  assert.ok(url.startsWith('https://mohnishbansaliitd-projects.github.io/money-os/?pair='));
  assert.ok(url.length < 220, `expected compact URL < 220 chars, got ${url.length}`);
  const parsedCompact = parseDevicePairParams(url.slice(url.indexOf('?')));
  assert.deepEqual(parsedCompact, {
    repo: DEFAULT_SYNC_REPO,
    file: DEFAULT_SYNC_FILE,
    token: secretToken,
  });

  const legacyPair = Buffer.from(JSON.stringify({ repo: 'owner/custom', token: 'tok99' })).toString('base64url');
  assert.deepEqual(parseDevicePairParams(`?pair=${legacyPair}`), {
    repo: 'owner/custom',
    file: DEFAULT_SYNC_FILE,
    token: 'tok99',
  });
  assert.equal(parseDevicePairParams(''), null);
  assert.equal(parseDevicePairParams('?pair=not-valid-base64!!!'), null);

  // SECURITY: even if token fields accidentally land on state, export/normalize strips them
  const polluted = validateAndNormalizeState({
    allowance: 20000,
    token: secretToken,
    syncToken: secretToken,
    money_os_sync_cfg_v1: cfg,
  });
  const exported = exportStateJSON(polluted);
  assert.ok(!exported.includes(secretToken));
  assert.ok(!exported.includes(SYNC_CFG_KEY));

  // Mock fetch for Private Repo Contents API + 409 SHA conflict retry
  const origFetch = globalThis.fetch;
  let getCount = 0;
  let putCount = 0;
  let lastPutBody = null;
  const localState = addTransaction(createEmptyState(20000, new Date(2026, 11, 24)), {
    id: 'local-tx',
    date: '2026-12-24',
    amount: 70,
    bucketId: 'sda',
    note: 'Momos ₹70',
  });
  const remoteStateV1 = addTransaction(createEmptyState(20000, new Date(2026, 11, 24)), {
    id: 'remote-tx-1',
    date: '2026-12-24',
    amount: 20,
    bucketId: 'campus',
    note: 'Nescafe ☕',
  });
  const remoteStateV2 = addTransaction(remoteStateV1, {
    id: 'remote-tx-2',
    date: '2026-12-24',
    amount: 15,
    bucketId: 'commute',
    note: 'Auto',
  });

  globalThis.fetch = async (reqUrl, opts = {}) => {
    const method = (opts.method || 'GET').toUpperCase();
    assert.match(reqUrl, /https:\/\/api\.github\.com\/repos\/mohnishbansaliitd-projects\/money-os-data\/contents\/money-os-state\.json/);
    if (method === 'GET') {
      getCount += 1;
      const bodyState = getCount === 1 ? remoteStateV1 : remoteStateV2;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          sha: getCount === 1 ? 'sha-1' : 'sha-2',
          content: encodeBase64UTF8(JSON.stringify(bodyState)),
        }),
      };
    }
    if (method === 'PUT') {
      putCount += 1;
      lastPutBody = JSON.parse(opts.body);
      if (putCount === 1) {
        return { ok: false, status: 409, json: async () => ({ message: 'conflict' }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ content: { sha: 'sha-3' } }),
      };
    }
    throw new Error(`Unexpected method ${method}`);
  };

  try {
    const res = await syncNow(localState, cfg);
    assert.equal(res.status, 'synced');
    assert.equal(getCount, 2, 'should re-pull after 409 conflict');
    assert.equal(putCount, 2, 'should retry PUT once after 409 conflict');
    assert.equal(lastPutBody.sha, 'sha-2');
    const mergedIds = res.mergedState.transactions.map((t) => t.id);
    assert.ok(mergedIds.includes('local-tx'));
    assert.ok(mergedIds.includes('remote-tx-1'));
    assert.ok(mergedIds.includes('remote-tx-2'));

    // Also test 404 pull returns { state: null, sha: null } and push works without sha
    globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    const emptyRemote = await pullRemoteState(cfg);
    assert.deepEqual(emptyRemote, { state: null, sha: null });

    let pushedNoSha = null;
    globalThis.fetch = async (_u, o) => {
      pushedNoSha = JSON.parse(o.body);
      return { ok: true, status: 201, json: async () => ({ content: { sha: 'sha-new' } }) };
    };
    const pushRes = await pushRemoteState(cfg, localState, null);
    assert.equal(pushRes.sha, 'sha-new');
    assert.equal('sha' in pushedNoSha, false);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('zero-dependency ISO QR generator handles short strings and 200+ char ?pair= URLs (v1–v12)', () => {
  const mHello = generateQRMatrix('HELLO');
  assert.equal(mHello.length, 21); // Version 1 = 21x21
  assert.equal(mHello[0].length, 21);
  // Finder pattern corners dark
  assert.equal(mHello[0][0], 1);
  assert.equal(mHello[0][20], 1);
  assert.equal(mHello[20][0], 1);

  const svgHello = renderQRSVG('HELLO', 180);
  assert.match(svgHello, /^<svg /);
  assert.match(svgHello, /fill="#FFFFFF"/);
  assert.match(svgHello, /fill="#141413"/);
  assert.match(svgHello, /viewBox="0 0 29 29"/); // 21 + 4*2 quiet zone

  // Realistic ~200 char GitHub Pages pairing URL (uses Version 9–10 w/ multi-block RS + alignment + version info!)
  const pairURL =
    'https://mohnishbansaliitd-projects.github.io/money-os/?pair=' +
    Buffer.from(
      JSON.stringify({
        r: DEFAULT_SYNC_REPO,
        t: 'github_pat_11ABCDEFG0123456789_abcdefghijklmnopqrstuvwxyz0123456789ABCDEF',
      })
    ).toString('base64url');
  assert.ok(pairURL.length >= 190 && pairURL.length <= 260, `pairURL len=${pairURL.length}`);

  const mPair = generateQRMatrix(pairURL);
  assert.ok(mPair.length >= 49 && mPair.length <= 65, `unexpected QR size ${mPair.length}`);
  assert.equal(mPair[0].length, mPair.length);

  // Dark module invariant: matrix[size - 8][8] === 1
  assert.equal(mPair[mPair.length - 8][8], 1);

  const svgPair = renderQRSVG(pairURL, 220);
  assert.match(svgPair, /<path d="/);
  assert.throws(() => generateQRMatrix('x'.repeat(400)), /too large/i);
});

test('v5 UPI QR parser, PhonePe/GPay deep-link builder, and formatPayeeBadge', () => {
  // Full official merchant QR string preserving mc, mode, orgid, sign, mid
  const fullQR =
    'upi://pay?pa=paytmqr281005050101@paytm&pn=Night%20Mess%20IITD&mc=5812&mode=02&orgid=159761&sign=MEUCIQD1234&mid=M123';
  const parsed = parseUpiQRString(fullQR);
  assert.ok(parsed);
  assert.equal(parsed.pa, 'paytmqr281005050101@paytm');
  assert.equal(parsed.pn, 'Night Mess IITD');
  assert.equal(parsed.rawParams.mc, '5812');
  assert.equal(parsed.rawParams.sign, 'MEUCIQD1234');
  assert.equal(parsed.rawParams.orgid, '159761');
  assert.equal(parsed.rawParams.mid, 'M123');
  assert.equal(parsed.isMerchantLikely, true);
  assert.equal(formatPayeeBadge(parsed), 'Verified QR');

  // Bare VPA
  const bare = parseUpiQRString('example.merchant@okaxis');
  assert.ok(bare);
  assert.equal(bare.pa, 'example.merchant@okaxis');
  assert.deepEqual(bare.rawParams, {});
  assert.equal(formatPayeeBadge(bare), 'UPI ID set');
  assert.equal(formatPayeeBadge({ pa: '', rawParams: {} }), 'Add UPI ID');

  // Reject invalid strings
  assert.equal(parseUpiQRString(''), null);
  assert.equal(parseUpiQRString('not-a-upi-id'), null);
  assert.equal(parseUpiQRString('upi://pay?pn=MissingPA'), null);
  assert.equal(parseUpiQRString('upi://pay?pa=bad@x'), null);

  // Bare launchers when no VPA
  assert.equal(buildUpiPaymentURL({ app: 'phonepe', pa: '' }), 'phonepe://');
  assert.equal(buildUpiPaymentURL({ app: 'gpay', pa: '' }), 'tez://');

  // Full PhonePe & GPay deep-links with preserved merchant params & 2-decimal am
  const pp = buildUpiPaymentURL({
    app: 'phonepe',
    pa: parsed.pa,
    pn: parsed.pn,
    amount: 70,
    note: 'Night Mess',
    rawParams: { ...parsed.rawParams, am: '999.00', cu: 'USD' }, // reserved keys ignored
  });
  assert.ok(pp.startsWith('phonepe://pay?'));
  assert.match(pp, /am=70\.00/);
  assert.match(pp, /cu=INR/);
  assert.match(pp, /pn=Night%20Mess%20IITD/);
  assert.match(pp, /mc=5812/);
  assert.match(pp, /sign=MEUCIQD1234/);
  assert.doesNotMatch(pp, /999\.00/);

  const gp = buildUpiPaymentURL({
    app: 'gpay',
    pa: 'example.merchant@okaxis',
    pn: 'SDA Shop',
    amount: 0,
    note: 'Momos',
  });
  assert.ok(gp.startsWith('tez://upi/pay?'));
  assert.doesNotMatch(gp, /[?&]am=/);
  assert.match(gp, /cu=INR/);
});

test('v5 savedPayees safety, pendingPayment confirm/cancel, and mergeStates tombstones', () => {
  const ref = new Date(2026, 11, 24);
  const sample = createSampleState(ref);
  assert.equal(sample.savedPayees.length, 3);
  for (const p of sample.savedPayees) {
    assert.equal(p.pa, '', 'sample payees MUST have empty pa for safety');
  }
  assert.equal(sample.pendingPayment, null);

  let state = createEmptyState(20000, ref);
  state = upsertSavedPayee(state, {
    id: 'payee_1',
    name: 'Hostel Juice',
    pa: 'juice@okicici',
    pn: 'Hostel Juice',
    bucketId: 'campus',
    tags: ['Juice', '#campus'],
    rawParams: { mc: '5812' },
  });
  assert.equal(state.savedPayees.length, 1);
  assert.deepEqual(state.savedPayees[0].tags, ['#juice', '#campus']);

  // Pending payment set -> cancel -> set -> confirm logs source: 'upi-pay'
  state = setPendingPayment(state, {
    amount: 120,
    payeeName: 'Hostel Juice',
    pa: 'juice@okicici',
    bucketId: 'campus',
    note: 'Banana Shake',
    tags: ['#protein'],
    app: 'gpay',
  });
  assert.equal(state.pendingPayment.app, 'GPay');
  state = cancelPendingPayment(state);
  assert.equal(state.pendingPayment, null);

  state = setPendingPayment(state, {
    amount: 120,
    payeeName: 'Hostel Juice',
    pa: 'juice@okicici',
    bucketId: 'campus',
    note: 'Banana Shake',
    tags: ['#protein'],
    app: 'phonepe',
  });
  const confirmed = confirmPendingPayment(state, ref);
  assert.equal(confirmed.state.pendingPayment, null);
  assert.equal(confirmed.tx.source, 'upi-pay');
  assert.equal(confirmed.tx.amount, 120);
  assert.equal(confirmed.tx.date, '2026-12-24');

  // mergeStates: unions savedPayees, honors tombstones, protects local pendingPayment
  const t1 = '2026-12-24T10:00:00.000Z';
  const t2 = '2026-12-24T11:00:00.000Z';
  const local = setPendingPayment(
    validateAndNormalizeState({
      updatedAt: t2,
      deletedIds: [{ id: 'p_del', deletedAt: t2 }],
      savedPayees: [
        { id: 'p_a', name: 'A Local', pa: 'a@okaxis', bucketId: 'campus', updatedAt: t2 },
      ],
    }),
    { amount: 50, payeeName: 'Waiting Local', bucketId: 'campus', app: 'phonepe' }
  );
  const remote = validateAndNormalizeState({
    updatedAt: t1,
    savedPayees: [
      { id: 'p_a', name: 'A Old', pa: 'old@okaxis', bucketId: 'campus', updatedAt: t1 },
      { id: 'p_b', name: 'B Remote', pa: 'b@okhdfc', bucketId: 'sda', updatedAt: t1 },
      { id: 'p_del', name: 'Deleted', pa: 'del@ybl', bucketId: 'campus', updatedAt: t1 },
    ],
    pendingPayment: { amount: 999, payeeName: 'Remote Pending', bucketId: 'parties', app: 'gpay' },
  });
  const merged = mergeStates(local, remote);
  assert.deepEqual(merged.savedPayees.map((p) => p.id).sort(), ['p_a', 'p_b']);
  assert.equal(merged.savedPayees.find((p) => p.id === 'p_a').name, 'A Local');
  assert.equal(merged.pendingPayment.payeeName, 'Waiting Local');
});

test('v7 Fold Money refund netting, clamping, sample seed, and mergeStates refund tombstones', () => {
  const ref = new Date(2026, 11, 24);
  const sample = createSampleState(ref);
  const partyTx = sample.transactions.find((t) => t.id === 'smp-12');
  assert.ok(partyTx, 'sample Delhi Party Night tx should exist');
  assert.equal(partyTx.refunds.length, 1);
  assert.equal(partyTx.refunds[0].from, 'Kabir');
  assert.equal(partyTx.refunds[0].amount, 500);
  assert.equal(getRefundedTotal(partyTx), 500);
  assert.equal(getNetAmount(partyTx), 1000);

  const sampleMetrics = computeMonthMetrics(sample, '2026-12', ref);
  assert.equal(sampleMetrics.totalRefunded, 500);
  assert.equal(sampleMetrics.partyPot.spent, 1250); // (1500 - 500) + 250 Uber

  // addTransactionRefund clamping & rejection checks
  let state = createEmptyState(20000, ref);
  state = addTransaction(state, { id: 'p-net', date: '2026-12-20', amount: 1200, bucketId: 'parties', note: 'Dinner' });
  const badMissing = addTransactionRefund(state, 'missing-id', { amount: 100, from: 'A' });
  assert.equal(badMissing.ok, false);
  const badAmt = addTransactionRefund(state, 'p-net', { amount: 0, from: 'A' });
  assert.equal(badAmt.ok, false);

  const r1 = addTransactionRefund(state, 'p-net', { amount: 400, from: 'Rohan', date: '2026-12-21' });
  assert.equal(r1.ok, true);
  assert.equal(r1.refund.amount, 400);
  state = r1.state;

  // Attempt refund exceeding remaining ₹800 -> clamps cleanly to ₹800
  const r2 = addTransactionRefund(state, 'p-net', { amount: 5000, from: 'Dev', date: '2026-12-22' });
  assert.equal(r2.ok, true);
  assert.equal(r2.refund.amount, 800);
  state = r2.state;
  assert.equal(getNetAmount(state.transactions[0]), 0);

  // Fully refunded -> further refund rejected
  const r3 = addTransactionRefund(state, 'p-net', { amount: 100, from: 'Late' });
  assert.equal(r3.ok, false);

  // Delete refund adds tombstone; mergeStates MUST NOT resurrect deleted refund while keeping live refunds
  const deletedRefundId = r1.refund.id;
  const keptRefundId = r2.refund.id;
  const remoteSnapshot = JSON.parse(JSON.stringify(state)); // still has both r1 and r2
  const localAfterDel = deleteTransactionRefund(state, 'p-net', deletedRefundId);
  assert.equal(getRefundedTotal(localAfterDel.transactions[0]), 800);

  const merged = mergeStates(localAfterDel, remoteSnapshot);
  const mergedRefIds = merged.transactions.find((t) => t.id === 'p-net').refunds.map((r) => r.id);
  assert.deepEqual(mergedRefIds, [keptRefundId]);
});

test('v7 Copilot safeToSpendRounded + unloggedSubsTotal + pacingSeries, Monarch sankeyFlow + privacyMode', () => {
  const ref = new Date(2026, 11, 24); // day 24 of 31 -> 8 days remaining
  let state = createEmptyState(20000, ref);
  assert.equal(state.privacyMode, false);

  // Active subscription NOT logged in 2026-12 deducts from safe-to-spend buffer
  state = addSubscription(state, { id: 'sub-u', name: 'Spotify', amount: 200, billingDay: 28, active: true, lastLoggedMonth: null });
  state = addSubscription(state, { id: 'sub-l', name: 'iCloud', amount: 75, billingDay: 5, active: true, lastLoggedMonth: '2026-12' });
  state = addTransaction(state, { id: 'c-1', date: '2026-12-10', amount: 600, bucketId: 'campus', note: 'Mess' });
  state = addTransaction(state, { id: 's-1', date: '2026-12-20', amount: 400, bucketId: 'sda', note: 'SDA' });
  state = toggleRingFence(state, '2026-12', 'wishlist'); // locks 3000
  state = toggleRingFence(state, '2026-12', 'buffer'); // locks 2000

  const m = computeMonthMetrics(state, '2026-12', ref);
  assert.equal(m.unloggedSubsTotal, 200);
  // dailyRoutineCap = 5800, spent = 1000, rem = 4800, minus unloggedSubs 200 = 4600, ÷ 8 days = 575
  assert.equal(m.safeToSpendExact, 575);
  assert.equal(m.safeToSpendToday, 575);
  assert.equal(m.safeToSpendRounded, 600);

  // pacingSeries covers days 1..24 with cumulative net routine spend vs smooth linear ideal
  assert.equal(m.pacingSeries.length, 24);
  assert.deepEqual(m.pacingSeries[0], { day: 1, actual: 0, ideal: Math.round(5800 / 31) });
  assert.equal(m.pacingSeries[9].actual, 600); // day 10
  assert.equal(m.pacingSeries[19].actual, 1000); // day 20
  assert.equal(m.pacingSeries[23].actual, 1000); // day 24

  // sankeyFlow: 5 nodes strictly summing to allowance (20000)
  assert.equal(m.sankeyFlow.totalInflow, 20000);
  assert.equal(m.sankeyFlow.overspent, 0);
  assert.equal(m.sankeyFlow.nodes.length, 5);
  const sankeySum = m.sankeyFlow.nodes.reduce((s, n) => s + n.amount, 0);
  assert.equal(sankeySum, 20000);
  assert.deepEqual(
    m.sankeyFlow.nodes.map((n) => n.id),
    ['ringfenced', 'food', 'parties', 'essentials', 'surplus']
  );

  // privacyMode normalization & device-local preservation on mergeStates
  const norm = validateAndNormalizeState({ allowance: 20000, privacyMode: true });
  assert.equal(norm.privacyMode, true);
  const merged = mergeStates(
    validateAndNormalizeState({ updatedAt: '2026-12-24T10:00:00.000Z', privacyMode: false }),
    validateAndNormalizeState({ updatedAt: '2026-12-24T12:00:00.000Z', privacyMode: true })
  );
  assert.equal(merged.privacyMode, false);
});

test('v8 offline jsQR round-trip decode, Campus QR matching, MCC guessing, SMS auto-detect & pending auto-clear', () => {
  // 1) Real QR round-trip: generateQRMatrix -> RGBA Uint8ClampedArray -> decodeQRImageData (jsQR)
  const payload = 'upi://pay?pa=nescafe.iitd@okaxis&pn=Nescafe%20IITD&mc=5812&sign=MEUCIQD123';
  const matrix = generateQRMatrix(payload);
  const n = matrix.length;
  const scale = 4;
  const quiet = 4;
  const side = (n + quiet * 2) * scale;
  const rgba = new Uint8ClampedArray(side * side * 4);
  rgba.fill(255); // pure white background + alpha=255
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (matrix[r][c] === 1) {
        for (let dy = 0; dy < scale; dy += 1) {
          for (let dx = 0; dx < scale; dx += 1) {
            const x = (c + quiet) * scale + dx;
            const y = (r + quiet) * scale + dy;
            const idx = (y * side + x) * 4;
            rgba[idx] = 20;
            rgba[idx + 1] = 20;
            rgba[idx + 2] = 19;
            rgba[idx + 3] = 255;
          }
        }
      }
    }
  }
  const decoded = decodeQRImageData(rgba, side, side);
  assert.equal(decoded, payload);

  // 2) Dynamic QR parsing with am & tn + saved payee matching
  const dynQR = parseUpiQRString(
    'upi://pay?pa=chai.point@okhdfc&pn=Chai%20Point&am=85.50&tn=Cutting%20Chai&mc=5812&mid=M_CHAI&orgid=159761'
  );
  assert.equal(dynQR.am, 85.5);
  assert.equal(dynQR.tn, 'Cutting Chai');

  const saved = [
    {
      id: 'p-chai',
      name: 'Hostel Chaiwala',
      pa: 'CHAI.POINT@okhdfc',
      pn: 'Chai Point',
      bucketId: 'campus',
      tags: ['#chai', '#campus'],
      rawParams: { mid: 'M_CHAI', orgid: '159761' },
      smsAliases: ['ramesh tea'],
    },
    {
      id: 'p-bar',
      name: 'HKV Social',
      pa: 'social@icici',
      pn: 'Social HKV',
      bucketId: 'parties',
      tags: ['#party', '#delhi'],
      rawParams: { mid: 'M_SOC', orgid: '991100' },
      smsAliases: [],
    },
  ];
  assert.equal(findSavedPayeeByQR(saved, dynQR)?.id, 'p-chai');
  assert.equal(
    findSavedPayeeByQR(saved, { pa: 'alt@ybl', pn: 'Other', rawParams: { mid: 'M_SOC' } })?.id,
    'p-bar'
  );
  assert.equal(
    findSavedPayeeByQR(saved, { pa: 'alt2@ybl', pn: 'chai point', rawParams: { orgid: '159761' } })?.id,
    'p-chai'
  );
  assert.equal(
    findSavedPayeeByQR(saved, { pa: 'unknown@ybl', pn: 'Unknown', rawParams: {} }),
    null
  );

  // 3) MCC smart bucket guessing
  assert.equal(guessBucketFromQR({ pa: 'x@ybl', pn: 'Campus Cafe', rawParams: { mc: '5812' } }).bucketId, 'campus');
  assert.equal(guessBucketFromQR({ pa: 'x@ybl', pn: 'SDA Momos', rawParams: { mc: '5812' } }).bucketId, 'sda');
  assert.equal(guessBucketFromQR({ pa: 'x@ybl', pn: 'Night Bar', rawParams: { mc: '5813' } }).bucketId, 'parties');
  assert.equal(guessBucketFromQR({ pa: 'x@ybl', pn: 'Apollo Med', rawParams: { mc: '5912' } }).bucketId, 'essentials');
  assert.equal(guessBucketFromQR({ pa: 'x@ybl', pn: 'Book Depot', rawParams: { mc: '5942' } }).bucketId, 'books');
  assert.equal(guessBucketFromQR({ pa: 'x@ybl', pn: 'Amul Eggs', rawParams: { mc: '5411' } }).bucketId, 'protein');

  // 4) Campus QR auto-detection in Bank SMS / deep-link
  const ref = new Date(2026, 11, 24);
  const aliasSms = 'Your A/C X1234 debited by Rs.40.00 on 24/12/26 towards UPI/RAMESH TEA/635800001111 -SBI';
  const smsHits = parseBankSMSText(aliasSms, ref, saved);
  assert.equal(smsHits.length, 1);
  assert.equal(smsHits[0].bucketId, 'campus');
  assert.equal(smsHits[0].note, 'Hostel Chaiwala');
  assert.equal(smsHits[0].matchedPayeeId, 'p-chai');
  assert.ok(smsHits[0].tags.includes('#chai'));
  assert.ok(smsHits[0].tags.includes('#upi'));

  // 5) shouldAutoClearPendingForSms: matches within 15 min, rejects stale or wrong amount
  const now = 1766560000000;
  const pending = { amount: 170, createdAt: now - 5 * 60 * 1000 };
  assert.equal(shouldAutoClearPendingForSms(pending, [{ amount: 170 }], now), true);
  assert.equal(shouldAutoClearPendingForSms(pending, [{ amount: 120 }], now), false);
  const stale = { amount: 170, createdAt: now - 16 * 60 * 1000 };
  assert.equal(shouldAutoClearPendingForSms(stale, [{ amount: 170 }], now), false);

  // 6) upsertSavedPayee persists smsAliases & scannedAt
  let s = createEmptyState(20000, ref);
  s = upsertSavedPayee(s, {
    id: 'p-nm',
    name: 'Night Mess',
    pa: 'nm@okaxis',
    pn: 'Night Mess IITD',
    bucketId: 'campus',
    smsAliases: ['NIGHT MESS', 'night mess', 'nm canteen'],
    scannedAt: '2026-12-24T10:00:00.000Z',
  });
  assert.deepEqual(s.savedPayees[0].smsAliases, ['NIGHT MESS', 'nm canteen']);
  assert.equal(s.savedPayees[0].scannedAt, '2026-12-24T10:00:00.000Z');
});

test('v9 device-local scan-pay prefs (preferredPayApp, autoLaunchPayOnScan) & tr param preservation', () => {
  const ref = new Date(2026, 11, 24);
  const empty = createEmptyState(20000, ref);
  assert.equal(empty.preferredPayApp, 'gpay');
  assert.equal(empty.autoLaunchPayOnScan, true);

  const sample = createSampleState(ref);
  assert.equal(sample.preferredPayApp, 'gpay');
  assert.equal(sample.autoLaunchPayOnScan, true);

  // Normalization: valid 'phonepe', invalid fallback 'gpay', non-boolean defaults to true
  assert.equal(validateAndNormalizeState({ preferredPayApp: 'phonepe', autoLaunchPayOnScan: false }).preferredPayApp, 'phonepe');
  assert.equal(validateAndNormalizeState({ preferredPayApp: 'phonepe', autoLaunchPayOnScan: false }).autoLaunchPayOnScan, false);
  assert.equal(validateAndNormalizeState({ preferredPayApp: 'venmo', autoLaunchPayOnScan: 'yes' }).preferredPayApp, 'gpay');
  assert.equal(validateAndNormalizeState({ preferredPayApp: 'venmo', autoLaunchPayOnScan: 'yes' }).autoLaunchPayOnScan, true);
  assert.equal(validateAndNormalizeState({ preferredPayApp: 'paytm' }).preferredPayApp, 'paytm');

  // Device-local preservation in mergeStates even when remote is newer
  const local = validateAndNormalizeState({
    updatedAt: '2026-12-24T10:00:00.000Z',
    preferredPayApp: 'gpay',
    autoLaunchPayOnScan: false,
  });
  const remote = validateAndNormalizeState({
    updatedAt: '2026-12-24T12:00:00.000Z',
    preferredPayApp: 'phonepe',
    autoLaunchPayOnScan: true,
  });
  const merged = mergeStates(local, remote);
  assert.equal(merged.preferredPayApp, 'gpay');
  assert.equal(merged.autoLaunchPayOnScan, false);

  // 'tr' transaction reference preserved in parseUpiQRString + buildUpiPaymentURL
  const qrWithTr = 'upi://pay?pa=canteen@okaxis&pn=IITD%20Canteen&mc=5812&tr=ORD_20261224_99&am=60';
  const parsed = parseUpiQRString(qrWithTr);
  assert.equal(parsed.rawParams.tr, 'ORD_20261224_99');
  const gpayUrl = buildUpiPaymentURL({
    app: 'gpay',
    pa: parsed.pa,
    pn: parsed.pn,
    amount: parsed.am,
    note: 'Snacks',
    rawParams: parsed.rawParams,
  });
  assert.ok(gpayUrl.startsWith('tez://upi/pay?'));
  assert.match(gpayUrl, /tr=ORD_20261224_99/);
  const ppUrl = buildUpiPaymentURL({
    app: 'phonepe',
    pa: parsed.pa,
    pn: parsed.pn,
    amount: parsed.am,
    note: 'Snacks',
    rawParams: parsed.rawParams,
  });
  assert.ok(ppUrl.startsWith('phonepe://pay?'));
  assert.match(ppUrl, /tr=ORD_20261224_99/);
});

test('v10.2 merchant-safe signed rawQr preservation, Paytm deep-link, rawQr persistence & buildPayeeQRPayload', () => {
  // Bare Paytm launcher & full pay URL
  assert.equal(buildUpiPaymentURL({ app: 'paytm', pa: '' }), 'paytmmp://');
  const paytmUnsigned = buildUpiPaymentURL({
    app: 'paytm',
    pa: 'shop@okaxis',
    pn: 'Tea Stall',
    amount: 35,
    note: 'Chai',
  });
  assert.ok(paytmUnsigned.startsWith('paytmmp://pay?'));
  assert.match(paytmUnsigned, /am=35\.00/);
  assert.match(paytmUnsigned, /tn=Chai/);

  // Signed merchant QR MUST remain 100% untouched (no added/mutated am or tn)
  const signedRaw =
    'upi://pay?pa=paytmqr281005@paytm&pn=Night%20Mess&mc=5812&mode=02&orgid=159761&sign=MEUCIQDxyz987';
  const parsedSigned = parseUpiQRString(signedRaw);
  assert.equal(parsedSigned.rawQr, signedRaw);
  assert.equal(hasSignedQrParam(parsedSigned.rawQr), true);

  for (const [app, prefix] of [
    ['gpay', 'tez://upi/pay?'],
    ['phonepe', 'phonepe://pay?'],
    ['paytm', 'paytmmp://pay?'],
  ]) {
    const out = buildUpiPaymentURL({
      app,
      pa: parsedSigned.pa,
      pn: parsedSigned.pn,
      amount: 120,
      note: 'Custom Note',
      rawParams: parsedSigned.rawParams,
      rawQr: parsedSigned.rawQr,
    });
    assert.equal(out, prefix + signedRaw.slice('upi://pay?'.length));
    assert.doesNotMatch(out, /[?&]am=/);
    assert.doesNotMatch(out, /[?&]tn=/);
  }

  // Unsigned rawQr still accepts injected amount/note
  const unsignedRaw = 'upi://pay?pa=nescafe.iitd@okaxis&pn=Nescafe&mc=5812';
  assert.equal(hasSignedQrParam(unsignedRaw), false);
  const injected = buildUpiPaymentURL({
    app: 'phonepe',
    pa: 'nescafe.iitd@okaxis',
    pn: 'Nescafe',
    amount: 40,
    note: 'Coffee',
    rawQr: unsignedRaw,
  });
  assert.match(injected, /am=40\.00/);
  assert.match(injected, /tn=Coffee/);

  // Persist rawQr in upsertSavedPayee + validateAndNormalizeState + buildPayeeQRPayload
  let st = createEmptyState(20000, new Date(2026, 11, 25));
  st = upsertSavedPayee(st, {
    id: 'p_signed',
    name: 'Night Mess',
    pa: parsedSigned.pa,
    pn: parsedSigned.pn,
    bucketId: 'campus',
    rawParams: parsedSigned.rawParams,
    rawQr: parsedSigned.rawQr,
  });
  const norm = validateAndNormalizeState(JSON.parse(JSON.stringify(st)));
  const saved = norm.savedPayees.find((p) => p.id === 'p_signed');
  assert.equal(saved.rawQr, signedRaw);
  assert.equal(buildPayeeQRPayload(saved), signedRaw);

  // Bare saved payee synthesizes standard upi://pay?pa=... payload
  assert.equal(
    buildPayeeQRPayload({ name: 'SDA Momos', pa: 'sda@okaxis', pn: 'SDA Momos' }),
    'upi://pay?pa=sda%40okaxis&pn=SDA%20Momos&cu=INR'
  );
  assert.equal(buildPayeeQRPayload({ name: 'Empty', pa: '' }), '');
});

test('v11 zero-SMS widget deep links, URL builders, and Scriptable generator', () => {
  const ref = new Date(2026, 11, 25);

  // Unsorted flag on ?add=
  const unsortedAdd = parseDeepLinkParams('?add=70&bucket=sda&note=SDA%20Momos&unsorted=1&auto=1', ref);
  assert.equal(unsortedAdd.kind, 'add');
  assert.equal(unsortedAdd.amount, 70);
  assert.equal(unsortedAdd.bucketId, 'sda');
  assert.equal(unsortedAdd.note, 'SDA Momos');
  assert.equal(unsortedAdd.unsorted, true);
  assert.equal(unsortedAdd.auto, true);

  // Unsorted default note
  const dumpAdd = parseDeepLinkParams('?add=40&unsorted=1&auto=1', ref);
  assert.equal(dumpAdd.kind, 'add');
  assert.equal(dumpAdd.note, 'Quick Dump');
  assert.equal(dumpAdd.unsorted, true);

  // ?focus=pad and ?quick=1
  const padLink = parseDeepLinkParams('?focus=pad&section=nescafe&unsorted=1', ref);
  assert.deepEqual(padLink, { kind: 'focus-pad', section: 'nescafe', unsorted: true, amount: 0 });
  const padBadSec = parseDeepLinkParams('?focus=pad&section=bogus&amount=120', ref);
  assert.deepEqual(padBadSec, { kind: 'focus-pad', section: null, unsorted: false, amount: 120 });
  const quickLink = parseDeepLinkParams('?quick=1', ref);
  assert.deepEqual(quickLink, { kind: 'focus-pad', section: null, unsorted: false, amount: 0 });

  // ?scan=1
  const scanLink = parseDeepLinkParams('?scan=1&app=paytm', ref);
  assert.deepEqual(scanLink, { kind: 'scan-pay', app: 'paytm' });
  const scanInvalidApp = parseDeepLinkParams('?scan=true&app=unknown', ref);
  assert.deepEqual(scanInvalidApp, { kind: 'scan-pay', app: null });

  // URL builders never emit ?sms=
  const base = 'https://mohnishbansaliitd-projects.github.io/money-os/';
  assert.equal(WIDGET_PRESETS.length, 4);
  assert.equal(WIDGET_MENU_BUCKETS.length, 7);

  const tplUrl = buildQuickAddUrl(base, {
    amount: '[Provided Input]',
    bucketId: 'campus',
    note: 'Night Mess',
    tags: ['night-mess', 'campus'],
    auto: true,
  });
  assert.equal(
    tplUrl,
    `${base}?add=[Provided Input]&bucket=campus&note=Night+Mess&tags=night-mess,campus&auto=1`
  );
  assert.doesNotMatch(tplUrl, /sms=/);

  const focusUrl = buildFocusPadUrl(base, { section: 'sda', unsorted: true });
  assert.equal(focusUrl, `${base}?focus=pad&section=sda&unsorted=1`);
  assert.doesNotMatch(focusUrl, /sms=/);

  const scanUrl = buildScanPayUrl(base, { app: 'gpay' });
  assert.equal(scanUrl, `${base}?scan=1&app=gpay`);
  assert.doesNotMatch(scanUrl, /sms=/);

  // Scriptable generator produces valid JS (top-level await supported natively in Scriptable)
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const script = generateScriptableWidgetCode({
    baseUrl: base,
    theme: 'dark',
    repo: 'user/money-os-data',
    file: 'money-os-data.json',
  });
  assert.doesNotThrow(() => new AsyncFunction(script));
  assert.match(script, /const GITHUB_TOKEN = "";/);
  assert.match(script, /accessoryCircular/);
  assert.match(script, /accessoryRectangular/);
  assert.match(script, /fam === "small"/);
  assert.match(script, /buildMedium/);
  assert.doesNotMatch(script, /\?sms=/);
});

test('v12 campus presets load cleanly with zero fabricated VPAs and support pluggable presets', () => {
  assert.equal(DEFAULT_CAMPUS_ID, 'iitd');
  const presets = listCampusPresets();
  assert.ok(presets.some((p) => p.id === 'iitd'));
  const iitd = getCampusPreset('iitd');
  assert.ok(iitd && iitd.stores.length >= 4);
  assert.ok(CAMPUS_PRESETS.iitd.stores.some((s) => /night mess/i.test(s.name)));
  assert.ok(CAMPUS_PRESETS.iitd.stores.some((s) => /nescafe/i.test(s.name)));
  assert.ok(CAMPUS_PRESETS.iitd.stores.some((s) => /sda/i.test(s.name)));

  const built = buildPresetStores('iitd', '2026-12-25T10:00:00.000Z');
  assert.equal(built.length, iitd.stores.length);
  for (const s of built) {
    assert.equal(s.vpa, '', `preset store ${s.name} must NOT contain fabricated VPA`);
    assert.equal(s.upiUriRaw, '', `preset store ${s.name} must NOT contain fabricated QR URI`);
    assert.equal(s.campusId, 'iitd');
    assert.equal(s.tapCount, 0);
    assert.equal(s.lastUsedAt, null);
  }

  // loadCampusPreset preserves already-scanned user store unless overwrite=true
  let st = createEmptyState(20000, new Date(2026, 11, 25));
  st = loadCampusPreset(st, 'iitd');
  const signedUri = 'upi://pay?pa=realshop@paytm&pn=Night%20Mess&mc=5812&mode=02&orgid=159761&sign=MEUCIQDreal123';
  st = upsertStore(st, {
    id: 'store_iitd_nightmess',
    name: 'Night Mess',
    category: 'campus',
    upiUriRaw: signedUri,
    vpa: 'realshop@paytm',
  });
  st = loadCampusPreset(st, 'iitd'); // re-load should keep user's scanned QR intact
  assert.equal(st.stores.find((s) => s.id === 'store_iitd_nightmess').upiUriRaw, signedUri);

  // Pluggable custom college JSON preset
  st = loadCampusPreset(st, 'iitb', {
    customPreset: {
      id: 'iitb',
      name: 'IIT Bombay',
      stores: [{ id: 'store_iitb_h2', name: 'H2 Canteen', category: 'campus', payeeName: 'H2 Canteen' }],
    },
  });
  assert.equal(st.campusId, 'iitb');
  const h2 = st.stores.find((s) => s.id === 'store_iitb_h2');
  assert.ok(h2);
  assert.equal(h2.vpa, '');
  assert.equal(h2.upiUriRaw, '');
});

test('v12 store CRUD, untouched signed QR preservation, handoff URL & mergeStates tombstone', () => {
  const ref = new Date(2026, 11, 25);
  const signedUri = 'upi://pay?pa=paytmqr998877@paytm&pn=Nescafe%20IITD&mc=5812&mode=02&orgid=159761&sign=ABC123XYZ%2B%3D';
  let st = createEmptyState(20000, ref);
  st = upsertStore(st, {
    id: 'store_ns',
    name: 'Nescafe IITD',
    category: 'campus',
    campusId: 'iitd',
    upiUriRaw: signedUri,
    payeeName: 'Nescafe IITD',
    vpa: 'paytmqr998877@paytm',
    tags: ['nescafe', '#campus'],
  });
  assert.equal(st.stores.length, 1);
  assert.equal(st.stores[0].upiUriRaw, signedUri);
  assert.equal(st.stores[0].tapCount, 0);

  // Tapping increments tapCount & updates lastUsedAt
  st = recordStoreTap(st, 'store_ns', '2026-12-25T15:00:00.000Z');
  assert.equal(st.stores[0].tapCount, 1);
  assert.equal(st.stores[0].lastUsedAt, '2026-12-25T15:00:00.000Z');

  // Round-trip via JSON backup preserves raw signed URI byte-for-byte
  const rt = parseImportedJSON(exportStateJSON(st));
  assert.equal(rt.stores[0].upiUriRaw, signedUri);
  assert.equal(rt.stores[0].tapCount, 1);

  // Handoff URL swaps ONLY scheme prefix for GPay, PhonePe, Paytm (never mutates sign or adds am=)
  const rawQuery = signedUri.slice('upi://pay?'.length);
  assert.equal(buildStoreHandoffURL(rt.stores[0], { app: 'gpay', amount: 0 }), `tez://upi/pay?${rawQuery}`);
  assert.equal(buildStoreHandoffURL(rt.stores[0], { app: 'phonepe', amount: 0 }), `phonepe://pay?${rawQuery}`);
  assert.equal(buildStoreHandoffURL(rt.stores[0], { app: 'paytm', amount: 0 }), `paytmmp://pay?${rawQuery}`);
  assert.equal(buildStoreHandoffURL(rt.stores[0], { app: 'gpay', amount: 90 }), `tez://upi/pay?${rawQuery}`);

  // Unsigned bare VPA store allows zero-amount GPay handoff without am=
  const bareStore = { id: 'store_bare', name: 'Tea Stall', vpa: 'tea@okaxis', payeeName: 'Tea Stall', upiUriRaw: '', category: 'campus' };
  const bareUrl = buildStoreHandoffURL(bareStore, { app: 'gpay', amount: 0 });
  assert.ok(bareUrl.startsWith('tez://upi/pay?'));
  assert.doesNotMatch(bareUrl, /[?&]am=/);

  // deleteStore writes tombstone honored by mergeStates
  const remoteCopy = JSON.parse(JSON.stringify(st));
  const localDeleted = deleteStore(st, 'store_ns');
  assert.equal(localDeleted.stores.length, 0);
  const merged = mergeStates(localDeleted, remoteCopy);
  assert.equal(merged.stores.length, 0);
});

test('v12 pendingPayment TTL, parseExpenseSMS, auto-match, duplicate refId rejection & expired fallback', () => {
  const t0 = Date.UTC(2026, 11, 25, 18, 0, 0);
  const store = {
    id: 'store_nm',
    name: 'Night Mess',
    category: 'campus',
    campusId: 'iitd',
    upiUriRaw: 'upi://pay?pa=nm@paytm&pn=Night%20Mess&mc=5812&sign=SIG123',
    payeeName: 'Night Mess IITD',
    vpa: 'nm@paytm',
    tags: ['#night-mess', '#campus'],
  };

  let st = createEmptyState(20000, new Date(t0));
  st = upsertStore(st, store);
  st = createPendingStoreIntent(st, st.stores[0], { app: 'gpay', nowMs: t0 });

  assert.equal(st.stores[0].tapCount, 1);
  assert.equal(st.pendingPayment.storeId, 'store_nm');
  assert.equal(st.pendingPayment.storeName, 'Night Mess');
  assert.equal(st.pendingPayment.category, 'campus');
  assert.equal(st.pendingPayment.status, 'awaiting_sms');
  assert.equal(st.pendingPayment.amount, 0);
  assert.equal(st.pendingPayment.app, 'GPay');
  assert.equal(PENDING_PAYMENT_TTL_MS, 20 * 60 * 1000);

  // Survives JSON round-trip with amount === 0
  st = validateAndNormalizeState(JSON.parse(JSON.stringify(st)));
  assert.equal(st.pendingPayment.status, 'awaiting_sms');
  assert.equal(st.pendingPayment.storeId, 'store_nm');

  // TTL check: active at 0m & 19m, expired at 21m
  assert.equal(isPendingPaymentActive(st.pendingPayment, t0), true);
  assert.equal(isPendingPaymentActive(st.pendingPayment, t0 + 19 * 60 * 1000), true);
  assert.equal(isPendingPaymentActive(st.pendingPayment, t0 + 21 * 60 * 1000), false);

  // parseExpenseSMS extracts SBI, ICICI, HDFC debits and rejects OTP/credit
  assert.equal(parseExpenseSMS('Your OTP for transaction of Rs 1,200 is 445566.', new Date(t0)), null);
  assert.equal(parseExpenseSMS('Rs 500.00 credited to your A/c XX1234 via UPI.', new Date(t0)), null);

  const smsSbi = 'Dear UPI user A/C X1234 debited by 85.00 on date 25Dec26 trf to PAYTMQR8899 Refno 635912345678. -SBI';
  const parsedSbi = parseExpenseSMS(smsSbi, new Date(t0 + 2 * 60 * 1000));
  assert.equal(parsedSbi.amount, 85);
  assert.equal(parsedSbi.refId, '635912345678');
  assert.equal(parsedSbi.bank, 'SBI');
  assert.ok(parsedSbi.merchantHint);
  assert.equal(parsedSbi.timestamp, t0 + 2 * 60 * 1000);

  const parsedHdfc = parseExpenseSMS(
    'Sent Rs.60.00 from HDFC Bank A/c **4321 to vpa@okaxis on 25-12-26. Ref 635900001122',
    new Date(t0 + 3 * 60 * 1000)
  );
  assert.equal(parsedHdfc.bank, 'HDFC');
  assert.equal(parsedHdfc.amount, 60);
  assert.equal(parsedHdfc.refId, '635900001122');

  // Exact pending match within TTL
  assert.equal(matchSmsToPendingPayment(parsedSbi, st.pendingPayment).matched, true);
  const res1 = ingestExpenseSmsWithPendingMatch(st, parsedSbi, { nowMs: t0 + 2 * 60 * 1000 });
  assert.equal(res1.ok, true);
  assert.equal(res1.status, 'matched_pending');
  assert.equal(res1.matchedStoreId, 'store_nm');
  assert.equal(res1.state.pendingPayment, null);
  assert.equal(res1.tx.amount, 85);
  assert.equal(res1.tx.note, 'Night Mess');
  assert.equal(res1.tx.bucketId, 'campus');
  assert.equal(res1.tx.upiRef, '635912345678');
  assert.equal(res1.tx.unsorted, false);
  assert.equal(res1.toast, 'Logged ₹85 at Night Mess via GPay SMS');

  // Duplicate refId rejection (must NOT create a second transaction)
  const resDup = ingestExpenseSmsWithPendingMatch(res1.state, parsedSbi, { nowMs: t0 + 4 * 60 * 1000 });
  assert.equal(resDup.ok, false);
  assert.equal(resDup.status, 'duplicate');
  assert.equal(resDup.state.transactions.length, 1);

  // Expired pending intent (> 20 min) falls back to Unsorted for 1-tap triage
  let stExpired = createPendingStoreIntent(res1.state, st.stores[0], { app: 'gpay', nowMs: t0 });
  const lateSms = parseExpenseSMS(
    'ICICI Bank Acct XX567 debited for Rs 140.00 on 25-Dec-26; UNKNOWN SHOP credited. UPI:635988887777.',
    new Date(t0 + 25 * 60 * 1000)
  );
  assert.equal(matchSmsToPendingPayment(lateSms, stExpired.pendingPayment).matched, false);
  const resExp = ingestExpenseSmsWithPendingMatch(stExpired, lateSms, { nowMs: t0 + 25 * 60 * 1000 });
  assert.equal(resExp.ok, true);
  assert.equal(resExp.status, 'expired_fallback_unsorted');
  assert.equal(resExp.state.pendingPayment, null);
  assert.equal(resExp.tx.amount, 140);
  assert.equal(resExp.tx.unsorted, true);
  assert.ok(resExp.tx.tags.includes('#unsorted'));
  assert.equal(resExp.tx.upiRef, '635988887777');
});
