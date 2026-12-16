import assert from 'node:assert/strict';
import test from 'node:test';
import { readReportScope, reportCsv, reportDates, reportItem, reportKind, reportKindLabel, reportPath, reportPayment, reportRows, summarizeReport } from '../src/business-report.ts';
import { tr } from '../src/i18n.ts';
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

test('menu trial reconciles all seven types with scoped receipts and retains coffee ranking', () => {
  const { machines, transactions } = createDemo(today, 'normal', 'KH', true);
  const scope = readReportScope('period=week', 'KH', 'KHR', today);
  const report = summarizeReport(transactions, machines, scope, today);
  assert.deepEqual(report.menus.map(group => group.kind), ['mini','condom','water','snack','protein','coffee','wallMount']);
  assert.deepEqual(report.menu, report.menus.find(group => group.kind === 'coffee')!.items);
  for (const group of report.menus) {
    assert.equal(group.gross, new Map(report.kindSales).get(group.kind));
    assert.ok(group.items.length > 1);
    const ledger = reportRows(transactions, machines, { ...scope, kind: group.kind }, report.dates!);
    for (const [index, item] of group.items.entries()) {
      if (index) assert.ok(item.quantity <= group.items[index-1].quantity);
      const query = reportPath({ ...scope, kind: group.kind }, 'ledger').split('?')[1] + '&item=' + encodeURIComponent(item.name);
      const name = reportItem(query, 'KH', readReportScope(query, 'KH', 'KHR', today));
      assert.equal(name, item.name);
      assert.equal(reportItem(query, 'VN', scope), null);
      const rows = ledger.filter(row => row.itemName === name);
      assert.equal(total(rows).gross, item.gross);
      assert.equal(rows.reduce((qty, row) => qty + row.quantity, 0), item.quantity);
    }
  }
  assert.equal(report.menus.filter(group => group.items.some(item => item.name === 'Green tea')).length, 2);
});

test('menu trial leaves the base fleet intact and respects currency, site, ownership and machine filters', () => {
  const base = createDemo(today);
  assert.equal(base.machines.length, 16);
  const { machines, transactions } = createDemo(today, 'normal', 'KH', true);
  const scope = readReportScope('period=week', 'KH', 'KHR', today);
  // The fourteen-type trial keeps the original receipts for all retained machines.
  const retained = base.machines.filter(machine => machine.kind !== 'other' && machine.kind !== 'noodle');
  assert.ok(retained.every(machine => machines.some(m => m.id === machine.id)));
  const regular = summarizeReport(base.transactions, retained, scope, today);
  const originalIds = new Set(base.machines.map(m => m.id));
  const original = summarizeReport(transactions.filter(row => originalIds.has(row.machineId)), machines, scope, today);
  assert.deepEqual(original.sums, regular.sums);
  assert.deepEqual(original.menu, regular.menu);
  const filtered = (change: Partial<typeof scope>) => summarizeReport(transactions, machines, { ...scope, ...change }, today).menus;
  assert.deepEqual(filtered({currency: 'USD'}).map(g => g.kind), ['mini']);
  assert.deepEqual(filtered({machine: 'SW-CM007'}), []);
  assert.deepEqual(filtered({kind: 'ice'}), []);
  assert.deepEqual(filtered({location: 'tk', kind: 'protein'}), []);
  assert.deepEqual(filtered({location: 'bkk', machine: 'PV-BK017'}).map(g => g.kind), ['protein']);
  assert.deepEqual(filtered({machine: 'WM-CM018'}).map(g => g.kind), ['wallMount']);
});

test('the Cambodia report trial shows exactly fourteen machine types with matching ledgers', () => {
  const { machines, transactions } = createDemo(today, 'normal', 'KH', true);
  const scope = readReportScope('period=week', 'KH', 'KHR', today);
  const report = summarizeReport(transactions, machines, scope, today);
  const labels = report.kindSales.map(([kind]) => reportKindLabel(kind, key => tr('en', key)));
  assert.deepEqual(labels.sort(), [
    'Water vending', 'Ice vending', 'Wall mount vending', 'Condom vending', 'Detergent vending',
    'Vending machine', 'Minibox', 'Coffee vending', 'Protein vending', 'EV Charger', 'Wash', 'Dry',
    'Helmet cleaning vending', 'Shoe cleaning vending',
  ].sort());
  assert.equal(report.kindSales.reduce((sum, [, gross]) => sum + gross, 0), report.sums.gross);
  for (const [kind, gross] of report.kindSales) {
    const link = reportPath({ ...scope, kind }, 'ledger');
    const decoded = readReportScope(link.split('?')[1], 'KH', 'KHR', today);
    const rows = reportRows(transactions, machines, decoded, report.dates!);
    assert.ok(rows.length > 0);
    assert.ok(rows.every(row => reportKind(machines.find(m => m.id === row.machineId)!) === kind));
    assert.equal(total(rows).gross, gross);
    assert.equal(rows.reduce((sum, row) => sum + row.quantity, 0), new Map(report.quantities).get(kind));
    if (kind === 'wash') assert.ok(rows.every(row => row.machineId === 'WS-PH004'));
    if (kind === 'dryer') assert.ok(rows.every(row => row.machineId === 'DR-PH019'));
  }
});
