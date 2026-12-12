import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo, marketLocations, total } from '../src/data.ts';
import { taxDates, taxProfile, taxTransactionsCsv, validTaxDates, vietnamTaxReport } from '../src/vietnam-tax.ts';

const today = '2026-12-11';
const range: [string, string] = ['2026-11-01', '2026-11-30'];
const fixtures = createDemo(today, 'normal', 'VN');
const data = { ...fixtures, locations: marketLocations('VN') };

test('Vietnam tax scopes reconcile VND revenue across products, business locations and machines', () => {
  const account = vietnamTaxReport(data, { type: 'account' }, range);
  assert.equal(account.machines.length, 12);
  assert.equal(account.products.length, 8);
  assert.equal(account.summary.gross, account.summary.cash + account.summary.digital);
  assert.equal(account.products.reduce((sum, row) => sum + row.gross, 0), account.summary.gross);
  assert.equal(account.machines.reduce((sum, row) => sum + row.gross, 0), account.summary.gross);
  const location = vietnamTaxReport(data, { type: 'location', id: 'tk' }, range);
  assert.ok(location.entries.every(({ machine }) => machine.location === 'tk'));
  const ids = location.machines.map(({ machine }) => machine.id);
  const machines = vietnamTaxReport(data, { type: 'machines', ids: [...ids, ids[0], 'unknown'] }, range);
  assert.deepEqual(machines.summary, location.summary);
  assert.deepEqual(account.summary, total(fixtures.transactions.filter(row => row.day >= range[0] && row.day <= range[1])));
  assert.equal(vietnamTaxReport({ ...createDemo(today), locations: [] }, { type: 'account' }, range).summary.gross, 0);
});

test('tax reporting uses complete past calendar quarters and rejects invalid or future dates', () => {
  assert.deepEqual(taxDates('taxLastQuarter', '2026-01-01', range), ['2025-10-01', '2025-12-31']);
  assert.deepEqual(taxDates('taxLastQuarter', '2026-12-11', range), ['2026-07-01', '2026-09-30']);
  assert.deepEqual(taxDates('taxThisYear', today, range), ['2026-01-01', today]);
  assert.ok(validTaxDates(range, today));
  assert.equal(validTaxDates(['2026-02-30', today], today), false);
  assert.equal(validTaxDates([today, '2026-12-12'], today), false);
});

test('taxpayer information keeps Vietnamese text and leading zeros', () => {
  const profile = { type: 'household', name: '  Cửa hàng mẫu  ', taxId: '012345678901', address: ' Quận 12 ' };
  assert.deepEqual(taxProfile(profile), { ...profile, name: 'Cửa hàng mẫu', address: 'Quận 12' });
  assert.equal(taxProfile({ ...profile, address: ' ' }), undefined);
  assert.equal(taxProfile({ ...profile, taxId: 123 }), undefined);
});

test('transaction CSV preserves amounts and protects spreadsheet cells containing customer-entered formulas', () => {
  const unsafe = { ...data.locations[0], name: '=HYPERLINK("test")' };
  const report = vietnamTaxReport({ ...data, locations: [unsafe, ...data.locations.slice(1)] }, { type: 'location', id: unsafe.id }, range);
  const csv = taxTransactionsCsv(report, () => 'Nước uống');
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes(`"'=HYPERLINK(""test"")"`));
  assert.ok(csv.includes('Dữ liệu mô phỏng'));
  assert.equal(csv.trimEnd().split('\r\n').length, report.entries.length + 1);
});
