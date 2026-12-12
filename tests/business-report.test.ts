import assert from 'node:assert/strict';
import test from 'node:test';
import { readReportScope, reportCsv, reportDates, reportPath, reportPayment, reportRows, summarizeReport } from '../src/business-report.ts';
import { createDemo, offsetDay, total } from '../src/data.ts';

const today = '2026-12-12';

test('a report, its ledger and both payment totals share the same owner-only scope in each currency', () => {
  for (const [market, currencies] of [['KH', ['KHR', 'USD']], ['VN', ['VND']], ['LA', ['LAK']]] as const) {
    const { machines, transactions } = createDemo(today, 'normal', market);
    for (const currency of currencies) {
      const scope = readReportScope('period=week', market, currency, today);
      const report = summarizeReport(transactions, machines, scope, today);
      assert.ok(report.dates && report.rows.length > 0);
      const query = reportPath(scope, 'ledger', 'digital').split('?')[1];
      const reloaded = readReportScope(query, market, currency, today);
      assert.deepEqual(reloaded, scope);
      const rows = reportRows(transactions, machines, reloaded, report.dates, reportPayment(query, market));
      assert.equal(total(rows).gross, report.sums.digital);
      assert.equal(report.sums.gross, report.sums.cash + report.sums.digital);
      assert.equal(report.kindSales.reduce((sum, [, amount]) => sum + amount, 0), report.sums.gross);
      assert.equal(report.locationSales.reduce((sum, [, amount]) => sum + amount, 0), report.sums.gross);
      assert.ok(report.rows.every(row => row.currency === currency && !machines.find(machine => machine.id === row.machineId)?.delegatedRole));
    }
  }
});

test('scope links preserve encoded filters and a different market uses its own defaults', () => {
  const dates = ['2026-11-30', today] as const;
  const scope = { ...readReportScope('', 'KH', 'USD', today), period: 'custom' as const, custom: dates, location: 'market & street + #2' };
  const query = reportPath(scope, 'ledger', 'cash').split('?')[1];
  assert.deepEqual(readReportScope(query, 'KH', 'KHR', today), scope);
  assert.deepEqual(reportDates(scope, today), dates);
  assert.deepEqual(readReportScope(query, 'VN', 'VND', today), readReportScope('', 'VN', 'VND', today));
  assert.equal(reportPayment(query, 'VN'), 'all');
  assert.equal(reportDates({ ...scope, custom: ['2026-11-31', today] }, today), null);
  assert.equal(reportDates({ ...scope, custom: ['2026-09-01', today] }, today), null);
  assert.equal(reportDates({ ...scope, custom: [today, '2026-12-13'] }, today), null);
});

test('one-machine drill-down also matches type, location, dates and ownership', () => {
  const { machines, transactions } = createDemo(today);
  const all = readReportScope('period=today', 'KH', 'KHR', today);
  const scoped = { ...all, location: 'tk', kind: 'water', machine: 'SW-TK001' };
  const report = summarizeReport(transactions, machines, scoped, today);
  assert.ok(report.rows.length > 0);
  assert.ok(report.rows.every(row => row.machineId === 'SW-TK001' && row.day === today));
  assert.equal(summarizeReport(transactions, machines, { ...scoped, location: 'chip' }, today).rows.length, 0);
  assert.equal(summarizeReport(transactions, machines, { ...all, machine: 'SW-CM007' }, today).rows.length, 0);
});

test('CSV preserves USD cents and safely quotes menu names, while direct-payment CSV omits owner share', () => {
  const transactions = createDemo(today).transactions;
  const usd = readReportScope('', 'KH', 'USD', today);
  const sample = { ...transactions.find(row => row.currency === 'USD')!, itemName: '=SUM("1")', gross: 125, owner: 99 };
  assert.match(reportCsv([sample], usd), /"'=SUM\(""1""\)","digital",\d+,"USD",1\.25,0\.99,"Demo"/);
  const vn = readReportScope('', 'VN', 'VND', today);
  const csv = reportCsv([{ ...sample, currency: 'VND', gross: 15000, owner: 15000 }], vn);
  assert.match(csv, /"VND",15000,"Demo"/);
  assert.doesNotMatch(csv, /Owner earnings/);
});

test('a later demo business day preserves earlier receipts and their amounts', () => {
  const day = offsetDay(today, -2);
  const previous = createDemo(today).transactions.filter(row => row.day === day);
  const next = createDemo(offsetDay(today, 1)).transactions.filter(row => row.day === day);
  assert.ok(previous.length > 0);
  assert.deepEqual(next, previous);
});
