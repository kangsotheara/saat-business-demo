import test from 'node:test';
import assert from 'node:assert/strict';
import { moneyInput, recordedCosts, type Expense } from '../src/portfolio.ts';
import { scopedPath } from '../src/workspaces.ts';

const general: Expense = { day: '2026-12-16', unit: 'home', site: null, currency: 'KHR', amount: 120000, note: 'Electricity' };
const branch: Expense = { ...general, site: 'TK', amount: 30000, note: 'Supplies' };
const usd: Expense = { ...branch, currency: 'USD', amount: moneyInput('USD', 2.35) };
const expenses: Expense[] = [general, branch, usd, { ...branch, day: '2026-11-30' }, { ...branch, unit:'ev' }];

test('Monthly performance respects the current business, location, month and currency', () => {
  const all = recordedCosts(expenses, 'home', ['home'], '', 'KHR', '2026-12');
  assert.deepEqual(all, [general, branch]);
  assert.equal(all.reduce((sum, e) => sum + e.amount, 0), 150000);
  assert.deepEqual(recordedCosts(expenses, 'home', ['home'], 'TK', 'KHR', '2026-12'), [branch]);
  assert.deepEqual(recordedCosts(expenses, 'home', ['home'], 'TK', 'USD', '2026-12'), [usd]);
  assert.equal(usd.amount, 235);
  assert.deepEqual(recordedCosts(expenses, 'overview', ['home'], '', 'KHR', '2026-12-16'), all);
  assert.equal(recordedCosts(expenses, 'overview', ['home','ev'], '', 'KHR', '2026-12').length, 3);
});

test('Monthly performance and entry routes retain the business workspace', () => {
  assert.equal(scopedPath('analytics/monthly?currency=KHR','ev'), 'ev/analytics/monthly?currency=KHR');
  assert.equal(scopedPath('analytics/expense?currency=USD','overview'), 'overview/analytics/expense?currency=USD');
});
