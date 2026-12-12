import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo, total } from '../src/data.ts';
import { filterDueStatus, machineTransactions, monthlyMachineSales, salesReportRange } from '../src/machine-sales.ts';
import { createMachineReport } from '../src/machine-report-pdf.ts';
import { PDFDocument } from 'pdf-lib';

const today = '2026-03-05';

test('report periods use inclusive business dates and account for leap years and year boundaries', () => {
  assert.deepEqual(salesReportRange('month', today), ['2026-03-01', today]);
  assert.deepEqual(salesReportRange('lastMonth', '2024-03-01'), ['2024-02-01', '2024-02-29']);
  assert.deepEqual(salesReportRange('lastThreeMonths', today), ['2025-12-01', '2026-02-28']);
  assert.deepEqual(salesReportRange('lastSixMonths', today), ['2025-09-01', '2026-02-28']);
});

test('monthly totals reconcile for one machine and include months with zero sales', () => {
  const data = createDemo(today, 'normal', 'VN');
  const machine = data.machines[0];
  const matching = machineTransactions([...data.transactions, { ...data.transactions[0], day: '2026-03-06' }], machine, today);
  const [start, end] = salesReportRange('lastSixMonths', today);
  const months = monthlyMachineSales(matching, start, end);
  assert.equal(months.length, 6);
  assert.ok(months.every(month => month.cash > 0 && month.digital > 0 && month.gross === month.cash + month.digital));
  assert.equal(months.reduce((sum, month) => sum + month.gross, 0), total(matching.filter(row => row.day >= start && row.day <= end)).gross);
  assert.ok(matching.every(row => row.machineId === machine.id && row.day <= today && row.currency === 'VND'));
  assert.deepEqual(monthlyMachineSales([], start, end).map(month => month.gross), [0, 0, 0, 0, 0, 0]);
});

test('filter warnings distinguish overdue, due today, seven days away and later', () => {
  assert.equal(filterDueStatus('2026-03-04', today), 'filterOverdue');
  assert.equal(filterDueStatus(today, today), 'filterDueToday');
  assert.equal(filterDueStatus('2026-03-12', today), 'filterDueSoon');
  assert.equal(filterDueStatus('2026-03-13', today), 'filterNext');
});

test('PDF includes a summary page and paginates the selected machine transactions', async () => {
  const data = createDemo(today);
  const machine = data.machines[0];
  const [start, end] = salesReportRange('lastMonth', today);
  const rows = machineTransactions(data.transactions, machine, today).filter(row => row.day >= start && row.day <= end).slice(0, 38);
  const report = { machine, rows, start, end, today, business: 'SAAT (Demo)', owner: '', country: 'Cambodia' };
  const pdf = await PDFDocument.load(await createMachineReport(report));
  assert.equal(pdf.getPageCount(), 3);
  assert.equal(pdf.getTitle(), 'SAAT Machine Sales Report - ' + machine.id);
  const empty = await PDFDocument.load(await createMachineReport({ ...report, rows: [] }));
  assert.equal(empty.getPageCount(), 1);
});
