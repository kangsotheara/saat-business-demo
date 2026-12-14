import type { Machine, Market, Transaction } from './models.ts';
import type { DemoState } from './service.ts';
import { ownsMachine } from './machine-access.ts';
import {
  currency,
  prepaidFor,
  type Prepaid,
  type FeeSource,
  type SaleRate,
  type SaleCalculation,
} from './prepaid.ts';
import { register, businessFor } from './portfolio.ts';
import { preferences } from './workspaces.ts';

// Illustrative catalog only. Production returns the owner's actual contracts,
// prices, scopes, renewal dates and billable events from the billing service.
type Tariff = Record<Transaction['payment'], SaleRate>;
const rates: Record<Market, { reports: number; monitor: number } & Tariff> = {
  KH: {
    reports: 10000,
    monitor: 40000,
    cash: { kind: 'fixed', amount: 20 },
    digital: { kind: 'percentage', basisPoints: 150 },
  },
  VN: {
    reports: 50000,
    monitor: 200000,
    cash: { kind: 'fixed', amount: 100 },
    digital: { kind: 'percentage', basisPoints: 150 },
  },
  LA: {
    reports: 50000,
    monitor: 200000,
    cash: { kind: 'fixed', amount: 100 },
    digital: { kind: 'percentage', basisPoints: 150 },
  },
} as const;
type PlanKey = 'reports' | 'monitor';
type Cycle = 'monthly' | 'yearly';
export type Subscription = {
  key: PlanKey;
  scope: string;
  cycle: Cycle;
  amount: number;
  due: string;
  advanced: boolean;
  id: string;
};
function next(day: string, cycle: Cycle) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + (cycle === 'monthly' ? 1 : 12));
  return d.toISOString().slice(0, 10);
}
export function activePlans(state: DemoState, machines: readonly Machine[], today: string): Subscription[] {
  if (state.scenario === 'empty') return [];
  const registry = register(state),
    book = prepaidFor(state);
  const result: Subscription[] = [];
  const owned = machines.filter(ownsMachine);
  function add(key: PlanKey, scope: string, cycle: Cycle, anchor: string) {
    const date = anchor < today ? next(anchor, cycle) : anchor;
    const id = 'SUB-' + key + '-' + date;
    const advanced = book.entries.some((e) => e.kind === 'subscriptionFee' && e.id === id);
    result.push({
      key,
      scope,
      cycle,
      amount: rates[book.market][key],
      due: advanced ? next(date, cycle) : date,
      id,
      advanced,
    });
  }
  if (preferences(state).enabled.includes('home') && owned.some((m) => businessFor(registry, m) === 'home')) {
    add('reports', registry.units.home?.name || state.businessName, 'monthly', today.slice(0, 8) + '20');
  }
  const unit = owned.find((m) => m.id === 'SW-TK001');
  if (unit) add('monitor', unit.name + ' · ' + unit.id, 'yearly', today.slice(0, 4) + '-01-15');
  return result.sort((a, b) => a.due.localeCompare(b.due));
}

// Normalize USD cents for the sale basis. A fixed fee never depends on that basis.
// Production supplies the approved conversion and fee on each settled receipt.
export const demoKhrPerDollar = 4000;
export function quoteSale(market: Market, row: Transaction, rate: SaleRate) {
  if (!Number.isSafeInteger(row.gross) || row.gross <= 0) return;
  const usd = market === 'KH' && row.currency === 'USD';
  if (!usd && row.currency !== currency(market)) return;
  const convert = usd;
  const localGross = convert ? row.gross * (demoKhrPerDollar / 100) : row.gross;
  if (!Number.isSafeInteger(localGross)) return;
  const calculation: SaleCalculation = {
    rate: { ...rate },
    gross: row.gross,
    originalCurrency: row.currency,
    localGross,
    ...(convert ? { khrPerDollar: demoKhrPerDollar } : {}),
  };
  if (rate.kind === 'fixed') {
    if (!Number.isSafeInteger(rate.amount) || rate.amount <= 0) return;
    return { calculation, amount: rate.amount };
  }
  if (!Number.isInteger(rate.basisPoints) || rate.basisPoints <= 0 || rate.basisPoints > 10000) return;
  // Round once per receipt, half up to one whole unit of the prepaid currency.
  const amount = Number((BigInt(localGross) * BigInt(rate.basisPoints) + 5000n) / 10000n);
  return { calculation, amount };
}

export function saleFees(
  book: Prepaid,
  machines: readonly Machine[],
  transactions: readonly Transaction[],
  today: string,
  tariff: Tariff = rates[book.market],
) {
  const owned = new Set(machines.filter(ownsMachine).map((m) => m.id));
  const seen = new Set<string>();
  const paid = new Set(book.entries.filter((e) => e.kind === 'transactionFee').map((e) => e.id));
  function group(method: Transaction['payment']) {
    return {
      method,
      rate: tariff[method],
      count: 0,
      estimate: 0,
      converted: false,
      sample: undefined as Transaction | undefined,
    };
  }
  const groups = { cash: group('cash'), digital: group('digital') };
  for (const row of transactions) {
    if (!owned.has(row.machineId) || row.day !== today || seen.has(row.id)) continue;
    const bucket = groups[row.payment];
    const quote = quoteSale(book.market, row, bucket.rate);
    if (!quote) continue;
    seen.add(row.id);
    bucket.count++;
    bucket.estimate += quote.amount;
    bucket.converted ||= bucket.rate.kind === 'percentage' && !!quote.calculation.khrPerDollar;
    if (quote.amount && !paid.has('SALE-' + row.id) && (!bucket.sample || row.time > bucket.sample.time))
      bucket.sample = row;
  }
  return [groups.cash, groups.digital];
}
export function renewal(plan: Subscription, at: number) {
  if (plan.advanced) return;
  const source: FeeSource = { type: 'plan', key: plan.key, scope: plan.scope, due: plan.due, cycle: plan.cycle };
  return { type: 'subscriptionFee' as const, id: plan.id, amount: plan.amount, at, source };
}
export function saleCharge(
  market: Market,
  row: Transaction,
  at: number,
  rate: SaleRate = rates[market][row.payment],
) {
  const quote = quoteSale(market, row, rate);
  if (!quote?.amount) return;
  const source: FeeSource = {
    type: 'sale',
    method: row.payment,
    machine: row.machineId,
    receipt: row.id,
    calculation: quote.calculation,
  };
  return { type: 'transactionFee' as const, id: 'SALE-' + row.id, amount: quote.amount, at, source };
}
