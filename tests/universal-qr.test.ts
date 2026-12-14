import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemo } from '../src/data.ts';
import { trialState } from '../src/service.ts';
import { prepaidFor, post, demoPayload, qrDuration } from '../src/prepaid.ts';
import { resolveScan, confirmScan, invoices } from '../src/universal-qr.ts';

const state = trialState('?trial=1&market=KH')!;
const { machines } = createDemo('2026-12-14');
const qr = (code: string) => resolveScan(code, state, machines);
test('Activation and machine lookup accept exact demo references, including original printed tags', () => {
  assert.equal(qr('SAAT-DEMO:SW-TK001').kind, 'machine');
  assert.equal(qr('SAAT:1:MACHINE:SW-TK001').kind, 'machine');
  assert.equal(qr('SW-TK001').kind, 'machine');
  assert.equal(qr('DEMO-WATER').kind, 'activate');
  assert.equal(qr('SAAT:1:ACTIVATE:DEMO-EV').kind, 'activate');
  assert.equal(resolveScan('DEMO-WATER', state, [{ ...machines[0], id: 'DEMO-WATER' }]).kind, 'machine');
  assert.equal(resolveScan('SW-TK001', state, []).kind, 'error');
  assert.equal(qr('SAAT:1:STORE').kind, 'store');
});
test('Reject unknown links, real bank data, control characters and forged codes', () => {
  for (const code of [
    'https://example.org/SW-TK001',
    'javascript:SW-TK001',
    '000201fake',
    'SAAT:1:PAY:KH-1024:1000',
    'SAAT:1:ACTIVATE:DEMO-X',
    'SAAT:1:ACTIVATE:SW-TK001',
    'SAAT:2:STORE',
    'DEMO-EV\n',
    'x'.repeat(2048),
  ]) {
    assert.equal(qr(code).kind, 'error', code);
    assert.equal(confirmScan(state, code, state.salesOwnerId, 'KH', 1), state);
  }
});
test('Connection explicitly confirmed by the signed-in demo owner only', () => {
  const code = 'SAAT:1:CONNECT:COUNTER-01';
  assert.equal(qr(code).kind, 'connect');
  assert.equal(confirmScan(state, code, 'other', 'KH', 1), state);
  const done = confirmScan(state, code, state.salesOwnerId, 'KH', 1);
  assert.equal(done.scanRecords?.length, 1);
  assert.equal(confirmScan(done, code, state.salesOwnerId, 'KH', 2), done);
  assert.equal(resolveScan(code, { ...done, salesOwnerId: 'other' }, machines).kind, 'connect');
});
for (const market of ['KH', 'VN', 'LA'] as const)
  test(market + ' payment review uses fixed local reference and never debits the prepaid account', () => {
    const s = trialState('?trial=1&market=' + market)!;
    const code = 'SAAT:1:PAY:' + market + '-1024';
    const result = resolveScan(code, s, machines);
    assert.deepEqual(result, { kind: 'pay', invoice: invoices[market] });
    assert.equal(
      resolveScan('SAAT:1:PAY:' + (market === 'KH' ? 'LA' : 'KH') + '-1024', s, machines).kind,
      'error',
    );
    const done = confirmScan(s, code, s.salesOwnerId, market, 1);
    assert.equal(done.scanRecords?.length, 1);
    assert.equal(confirmScan(done, code, s.salesOwnerId, market, 2), done);
    assert.deepEqual(prepaidFor(done), prepaidFor(s));
    assert.equal(done.orders, s.orders);
    assert.equal(done.withdrawals, s.withdrawals);
  });
test('A prepaid QR can only reopen its matching unexpired intent', () => {
  const pending = post(state, prepaidFor(state), { type: 'start', amount: 5000, id: 'PP-QR', at: 10 });
  const code = demoPayload('KH', prepaidFor(pending).pending!);
  assert.equal(resolveScan(code, pending, machines, 100).kind, 'prepaid');
  assert.equal(resolveScan(code, pending, machines, 10 + qrDuration).kind, 'error');
  assert.equal(resolveScan(code, state, machines, 100).kind, 'error');
  assert.equal(resolveScan(code.replace('5000', '5001'), pending, machines, 100).kind, 'error');
  assert.equal(confirmScan(pending, code, state.salesOwnerId, 'KH', 100), pending);
});
