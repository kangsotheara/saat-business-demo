import type { Machine, Market, Transaction } from './models.ts';
import type { DemoState } from './service.ts';
import { ownsMachine } from './machine-access.ts';
import { prepaidFor, type Prepaid, type FeeSource } from './prepaid.ts';
import { register, businessFor } from './portfolio.ts';
import { preferences } from './workspaces.ts';

// Illustrative catalog only. Production returns the owner's actual contracts,
// prices, scopes, renewal dates and billable events from the billing service.
const rates = {
  KH: { reports: 10000, monitor: 40000, cash: 20, digital: 30 },
  VN: { reports: 50000, monitor: 200000, cash: 100, digital: 150 },
  LA: { reports: 50000, monitor: 200000, cash: 100, digital: 150 },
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

export function saleFees(
  book: Prepaid,
  machines: readonly Machine[],
  transactions: readonly Transaction[],
  today: string,
) {
  const owned = new Set(machines.filter(ownsMachine).map((m) => m.id));
  const seen = new Set<string>();
  const paid = new Set(book.entries.filter((e) => e.kind === 'transactionFee').map((e) => e.id));
  const rows = { cash: [] as Transaction[], digital: [] as Transaction[] };
  for (const row of transactions) {
    if (!owned.has(row.machineId) || row.day !== today || row.gross <= 0 || seen.has(row.id)) continue;
    seen.add(row.id);
    rows[row.payment].push(row);
  }
  return (['cash', 'digital'] as const).map((method) => {
    const count = rows[method].length;
    const amount = rates[book.market][method];
    const sample = rows[method]
      .filter((r) => !paid.has('SALE-' + r.id))
      .sort((a, b) => b.time.localeCompare(a.time))[0];
    return { method, count, amount, estimate: amount * count, sample };
  });
}
export function renewal(plan: Subscription, at: number) {
  if (plan.advanced) return;
  const source: FeeSource = { type: 'plan', key: plan.key, scope: plan.scope, due: plan.due, cycle: plan.cycle };
  return { type: 'subscriptionFee' as const, id: plan.id, amount: plan.amount, at, source };
}
export function saleCharge(market: Market, row: Transaction, at: number) {
  const source: FeeSource = { type: 'sale', method: row.payment, machine: row.machineId, receipt: row.id };
  return { type: 'transactionFee' as const, id: 'SALE-' + row.id, amount: rates[market][row.payment], at, source };
}
