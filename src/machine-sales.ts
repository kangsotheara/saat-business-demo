import { dateRange, offsetDay, total } from './data.ts';
import type { Machine, Transaction } from './models.ts';

export const salesReportPeriods = ['month', 'lastMonth', 'lastThreeMonths', 'lastSixMonths'] as const;
export type SalesReportPeriod = typeof salesReportPeriods[number];

export function monthStart(day: string, offset = 0) {
  const date = new Date(day.slice(0, 7) + '-01T12:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 10);
}

export function salesReportRange(period: SalesReportPeriod, today: string): [string, string] {
  if (period === 'month' || period === 'lastMonth') return dateRange(period, today);
  return [monthStart(today, period === 'lastThreeMonths' ? -3 : -6), offsetDay(monthStart(today), -1)];
}

export function machineTransactions(rows: readonly Transaction[], machine: Machine, today: string) {
  return rows.filter(row => row.machineId === machine.id && row.currency === machine.currency && row.day <= today);
}

export function monthlyMachineSales(rows: readonly Transaction[], start: string, end: string) {
  const byMonth = new Map<string, Transaction[]>();
  for (const row of rows) {
    if (row.day < start || row.day > end) continue;
    const month = row.day.slice(0, 7) + '-01';
    const group = byMonth.get(month) ?? [];
    group.push(row);
    byMonth.set(month, group);
  }
  const months = [];
  for (let month = monthStart(start); month <= end; month = monthStart(month, 1)) {
    months.push({ month, ...total(byMonth.get(month) ?? []) });
  }
  return months;
}

export function filterDueStatus(due: string, today: string) {
  if (due < today) return 'filterOverdue';
  if (due === today) return 'filterDueToday';
  return due <= offsetDay(today, 7) ? 'filterDueSoon' : 'filterNext';
}
