import { dateRange, minuteLabel, offsetDay, total } from './data.ts';
import { csvText } from './download.ts';
import { ownsMachine } from './machine-access.ts';
import { currencyForMarket, markets } from './markets.ts';
import type { Currency, Kind, Machine, Market, Transaction } from './models.ts';

export const reportPeriods = ['today', 'yesterday', 'week', 'month', 'lastMonth', 'custom'] as const;
export type ReportPeriod = typeof reportPeriods[number];
export type ReportPayment = Transaction['payment'] | 'all';
export type ReportDates = readonly [string, string];

export interface ReportScope {
  market: Market;
  currency: Currency;
  period: ReportPeriod;
  custom: ReportDates;
  kind: string;
  location: string;
  machine: string;
}

export function readReportScope(query: string, market: Market, currency: Currency, today: string): ReportScope {
  let params = new URLSearchParams(query);
  if (params.has('market') && params.get('market') !== market) params = new URLSearchParams();
  const period = reportPeriods.find(value => value === params.get('period')) ?? 'week';
  const week = dateRange('week', today);
  return {
    market, currency: currencyForMarket(market, params.get('currency') ?? currency), period,
    custom: [params.get('from') ?? week[0], params.get('to') ?? week[1]],
    kind: params.get('kind') ?? 'all', location: params.get('location') ?? 'all', machine: params.get('machine') ?? 'all',
  };
}

export function reportQuery(scope: ReportScope) {
  const params = new URLSearchParams({ market: scope.market, currency: scope.currency, period: scope.period });
  if (scope.period === 'custom') {
    params.set('from', scope.custom[0]);
    params.set('to', scope.custom[1]);
  }
  if (scope.kind !== 'all') params.set('kind', scope.kind);
  if (scope.location !== 'all') params.set('location', scope.location);
  if (scope.machine !== 'all') params.set('machine', scope.machine);
  return params;
}

export function reportPath(scope: ReportScope, view: 'analytics' | 'ledger' = 'analytics', payment: ReportPayment = 'all') {
  const params = reportQuery(scope);
  if (view === 'ledger' && payment !== 'all') params.set('payment', payment);
  return (view === 'ledger' ? 'ledger/report' : view) + '?' + params;
}

export function reportPayment(query: string, market: Market): ReportPayment {
  const params = new URLSearchParams(query);
  if (params.has('market') && params.get('market') !== market) return 'all';
  const value = params.get('payment');
  return value === 'cash' || value === 'digital' ? value : 'all';
}

export function oldestReportDate(today: string) {
  return offsetDay(today, -89);
}

function isDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && offsetDay(value, 0) === value;
}

export function reportDates(scope: ReportScope, today: string): ReportDates | null {
  if (scope.period !== 'custom') return dateRange(scope.period, today);
  const [from, to] = scope.custom;
  return isDate(from) && isDate(to) && from >= oldestReportDate(today) && from <= to && to <= today ? scope.custom : null;
}

// Preserve the demo's laundry hardware model while reporting each service separately.
export type ReportKind = Kind | 'dryer';
export const reportKinds: readonly ReportKind[] = [
  'water', 'ice', 'wallMount', 'condom', 'detergent', 'snack', 'mini', 'coffee', 'protein',
  'ev', 'wash', 'dryer', 'helmet', 'shoe',
  // Legacy types still have historical receipts outside the fourteen-type trial.
  'noodle', 'other',
];
export function reportKind(machine: Machine): ReportKind {
  return machine.device === 'dryer' ? 'dryer' : machine.kind;
}

const kindLabels = new Map<string, string>([
  ['water','reportWater'], ['ice','reportIce'], ['condom','reportCondom'], ['detergent','reportDetergent'],
  ['snack','reportVending'], ['mini','minibox'], ['coffee','coffeeVending'], ['ev','reportCharger'],
  ['wash','reportWash'], ['dryer','reportDry'],
]);
export function reportKindLabel(kind: string, t: (key: string) => string) {
  return t(kindLabels.get(kind) ?? kind);
}

export function matchesReportScope(machine: Machine, scope: ReportScope) {
  return ownsMachine(machine) && (scope.machine === 'all' || machine.id === scope.machine) &&
    (scope.kind === 'all' || reportKind(machine) === scope.kind) &&
    (scope.location === 'all' || (machine.location ?? '') === scope.location);
}

export function reportRows(transactions: readonly Transaction[], machines: readonly Machine[], scope: ReportScope,
  dates: ReportDates, payment: ReportPayment = 'all') {
  const ids = new Map(machines.filter(machine => matchesReportScope(machine, {...scope,location:'all'})).map(machine => [machine.id,machine.location]));
  return transactions.filter(row => ids.has(row.machineId) && (scope.location==='all'||((row.site===undefined?ids.get(row.machineId):row.site)??'')===scope.location) && row.currency === scope.currency &&
    row.day >= dates[0] && row.day <= dates[1] && (payment === 'all' || row.payment === payment));
}

function rankedGroups<T extends string>(groups: Map<T, number>) {
  return [...groups].sort(([left, a], [right, b]) => b - a || left.localeCompare(right));
}

export function searchReceipts(rows: Transaction[], query: string) {
  const terms = query.trim().toLowerCase().split(/\s+/);
  if (!terms[0]) return rows;
  return rows.filter(row => {
    const haystack = [row.id, row.machineId, row.itemName, row.day, row.time].join(' ').toLowerCase();
    return terms.every(term => haystack.includes(term));
  });
}

export const menuKinds = ['mini', 'condom', 'water', 'snack', 'protein', 'coffee', 'wallMount'] as const satisfies readonly Kind[];
type MenuKind = typeof menuKinds[number];
type ItemSales = { name: string; quantity: number; gross: number };
export function isMenuKind(kind: string): kind is MenuKind {
  return menuKinds.some(value => value === kind);
}

// Match the historical label within a machine type, even after a menu is edited.
export function reportItem(query: string, market: Market, scope?: ReportScope) {
  const params = new URLSearchParams(query);
  return scope && isMenuKind(scope.kind) && params.get('market') === market ? params.get('item') : null;
}

export function summarizeReport(transactions: readonly Transaction[], machines: readonly Machine[], scope: ReportScope, today: string, minute = 1439) {
  const dates = reportDates(scope, today);
  const rows = dates ? reportRows(transactions, machines, scope, dates) : [];
  const sums = total(rows);
  const kindSales = new Map<ReportKind, number>();
  const locationSales = new Map<string, number>();
  const quantities = new Map<ReportKind, number>();
  const itemsByKind = new Map<MenuKind, Map<string, ItemSales>>();
  const byPayment = { digital: { count: 0, owner: 0 }, cash: { count: 0, owner: 0 } };
  const byId = new Map(machines.map(machine => [machine.id, machine]));
  for (const row of rows) {
    const machine = byId.get(row.machineId);
    if (!machine) continue;
    const location = (row.site===undefined?machine.location:row.site) ?? '';
    byPayment[row.payment].count++;
    byPayment[row.payment].owner += row.owner;
    if (isMenuKind(machine.kind) && row.itemName) {
      const items = itemsByKind.get(machine.kind) ?? new Map<string, ItemSales>();
      const item = items.get(row.itemName) ?? { name: row.itemName, quantity: 0, gross: 0 };
      item.quantity += row.quantity;
      item.gross += row.gross;
      items.set(item.name, item);
      itemsByKind.set(machine.kind, items);
    }
    const kind = reportKind(machine);
    kindSales.set(kind, (kindSales.get(kind) ?? 0) + row.gross);
    locationSales.set(location, (locationSales.get(location) ?? 0) + row.gross);
    quantities.set(kind, (quantities.get(kind) ?? 0) + row.quantity);
  }
  let change: number | null = null;
  let comparison: { dates: ReportDates; amount: number; until?: string } | undefined;
  if (dates) {
    const [from, to] = dates;
    const dayCount = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
    const previousDates: ReportDates = [offsetDay(from, -dayCount), offsetDay(from, -1)];
    const until = to === today && minute < 1439 ? minuteLabel(minute) : undefined;
    const previous = total(reportRows(transactions, machines, scope, previousDates)
      .filter(row => !until || row.day !== previousDates[1] || row.time <= until)).gross;
    comparison = { dates: previousDates, amount: previous, until };
    if (previous > 0) change = (sums.gross - previous) / previous;
  }
  const menus = menuKinds.flatMap(kind => {
    const group = itemsByKind.get(kind);
    if (!group) return [];
    const items = [...group.values()].sort((a,b) => b.quantity - a.quantity || b.gross - a.gross || a.name.localeCompare(b.name));
    return [{ kind, items, gross: items.reduce((sum, item) => sum + item.gross, 0) }];
  });
  const menu = menus.find(group => group.kind === 'coffee')?.items ?? [];
  return { dates, rows, sums, change, comparison, menu, menus, byPayment, quantities: [...quantities], kindSales: rankedGroups(kindSales), locationSales: rankedGroups(locationSales) };
}

export function reportCsv(rows: readonly Transaction[], scope: ReportScope) {
  const showOwner = markets[scope.market].wallet;
  const header = ['Date', 'Time (UTC+07:00)', 'Transaction ID', 'Machine ID', 'Item', 'Payment method',
    'Quantity', 'Currency', 'Gross sales', ...(showOwner ? ['Owner earnings'] : []), 'Source'];
  const money = (amount: number) => scope.currency === 'USD' ? (amount / 100).toFixed(2) : String(amount);
  const data = rows.map(row => [
    ...[row.day, row.time, row.id, row.machineId, row.itemName ?? '', row.payment].map(csvText),
    row.quantity, csvText(scope.currency), money(row.gross), ...(showOwner ? [money(row.owner)] : []), csvText('Demo'),
  ].join(','));
  return '\uFEFF' + [header.map(csvText).join(','), ...data].join('\r\n') + '\r\n';
}
