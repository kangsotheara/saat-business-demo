import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultState, switchMarket, trialState, demoService } from '../src/service.ts';
import {
  balanceOf,
  prepaidFor,
  post,
  parseAmount,
  currency,
  provider,
  demoPayload,
  qrDuration,
} from '../src/prepaid.ts';
import { prepaidCopy } from '../src/prepaid-copy.ts';
import { tr } from '../src/i18n.ts';
import { marketRoute } from '../src/markets.ts';
import { resolveRoute } from '../src/workspaces.ts';

const start = { type: 'start' as const, id: 'PP-ABC', at: 1000, amount: 20000 };
const confirm = { type: 'confirm' as const, id: start.id, at: 1100 };
const total = (s: typeof defaultState) => balanceOf(prepaidFor(s));
for (const [market, code, rail] of [
  ['KH', 'KHR', 'KHQR'],
  ['VN', 'VND', 'VietQR'],
  ['LA', 'LAK', 'Lao QR'],
] as const) {
  test(market + ' prepaid credit requires one matching payment and never changes sales', () => {
    const state = switchMarket({ ...defaultState, currency: 'USD' }, market);
    const who = prepaidFor(state);
    assert.equal(currency(market), code);
    assert.equal(provider(market), rail);
    assert.equal(marketRoute('wallet', market), 'prepaid');
    assert.equal(marketRoute('prepaid', market), 'prepaid');
    const pending = post(state, who, start);
    assert.equal(total(pending), 0);
    assert.equal(post(pending, who, { ...start, id: 'different' }), pending);
    const payload = demoPayload(market, prepaidFor(pending).pending!);
    assert.ok(payload.includes('SAAT DEMO ONLY|PREPAID|' + market + '|' + rail + '|' + code + '|20000|PP-ABC'));
    assert.ok(!payload.includes(who.owner));
    assert.equal(post(pending, who, { ...confirm, id: 'other' }), pending);
    assert.equal(post(pending, { ...who, owner: 'other' }, confirm), pending);
    const paid = post(pending, who, confirm);
    assert.equal(total(paid), 20000);
    assert.equal(post(paid, who, confirm), paid);
    assert.equal(post(paid, who, start), paid);
    assert.equal(prepaidFor(paid).pending, undefined);
    assert.equal(prepaidFor(paid).entries.length, 1);
    assert.equal(paid.withdrawals, state.withdrawals);
    assert.equal(paid.orders, state.orders);
    assert.equal(total({ ...paid, salesOwnerId: 'another' }), 0);
    assert.equal(total(trialState('?trial=1&market=' + market)!), 0);
  });
}
test('Expired and cancelled payments never credit. Replacing a QR invalidates its old reference', () => {
  const state = defaultState,
    who = prepaidFor(state);
  const pending = post(state, who, start);
  const cancelled = post(pending, who, { ...confirm, type: 'cancel' });
  assert.equal(post(cancelled, who, confirm), cancelled);
  const at = start.at + qrDuration;
  assert.equal(post(pending, who, { ...confirm, at }), pending);
  const renewed = post(pending, who, { ...start, id: 'new', at });
  assert.equal(post(renewed, who, { ...confirm, at }), renewed);
  assert.equal(total(post(renewed, who, { ...confirm, id: 'new', at: at + 1 })), 20000);
});
test('Transaction and subscription deductions are independent, bounded and idempotent', () => {
  const who = prepaidFor(defaultState);
  const paid = post(post(defaultState, who, start), who, confirm);
  const charge = { type: 'transactionFee' as const, amount: 1000, id: 'tx1', at: 1200 };
  const debited = post(paid, who, charge);
  assert.equal(total(debited), 19000);
  assert.equal(post(debited, who, charge), debited);
  const sub = { type: 'subscriptionFee' as const, id: 'sub1', at: 1300, amount: 19000 };
  assert.equal(post(debited, who, { ...sub, amount: 19001 }), debited);
  const end = post(debited, who, sub);
  assert.equal(total(end), 0);
  assert.deepEqual(
    prepaidFor(end).entries.map((e) => e.kind),
    ['subscriptionFee', 'transactionFee', 'topUp'],
  );
  for (const amount of [0, -1, NaN, Infinity, 1.1, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(post(defaultState, who, { ...start, amount }), defaultState);
    assert.equal(post(paid, who, { ...charge, amount }), paid);
  }
});
test('Country switching preserves pending and confirmed entries behind the correct owner after reload', () => {
  const who = prepaidFor(defaultState);
  const pending = post(defaultState, who, start);
  const vn = switchMarket(pending, 'VN');
  assert.equal(post(vn, who, confirm), vn);
  assert.equal(prepaidFor(vn).pending, undefined);
  const paid = post(switchMarket(vn, 'KH'), who, confirm);
  assert.equal(total(switchMarket(paid, 'LA')), 0);
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { setItem: (k: string, v: string) => storage.set(k, v), getItem: (k: string) => storage.get(k) },
  });
  try {
    assert.ok(demoService.persist(paid));
    assert.equal(total(demoService.read()), 20000);
    assert.equal(total(demoService.read({ id: 'someone-else', market: 'KH', phone: 'test' })), 0);
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
test('Amounts, translations and direct links stay unambiguous', () => {
  for (const bad of ['0', '', '-100', '1e4', '1.1', '10 000', '12,000', ' 1', '9007199254740992'])
    assert.equal(parseAmount(bad), undefined);
  assert.equal(parseAmount('10000'), 10000);
  for (const k of Object.keys(prepaidCopy))
    for (const lang of ['en', 'km', 'vi', 'lo'] as const) assert.ok(tr(lang, k) && tr(lang, k) !== k);
  assert.equal(resolveRoute('prepaid', { primary: 'wash', enabled: ['wash'] }), 'wash/prepaid');
});
