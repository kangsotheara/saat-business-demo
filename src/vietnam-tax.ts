import { dateRange, offsetDay, total } from './data.ts';
import { csvText } from './download.ts';
import type { BusinessLocation, Kind, Machine, Transaction } from './models.ts';

export const taxpayerTypes = ['company', 'household', 'individual'] as const;
export type TaxpayerType = typeof taxpayerTypes[number];
export interface VietnamTaxProfile {
  type: TaxpayerType;
  name: string;
  taxId: string;
  address: string;
}

export function taxProfile(value: unknown): VietnamTaxProfile | undefined {
  if (!value || typeof value !== 'object') return;
  const { type, name, taxId, address } = value as Partial<VietnamTaxProfile>;
  if (!type || !taxpayerTypes.includes(type) || typeof name !== 'string' ||
      typeof taxId !== 'string' || typeof address !== 'string') return;
  const cleaned = { type, name: name.trim(), taxId: taxId.trim(), address: address.trim() };
  if (!cleaned.name || cleaned.name.length > 160 || !cleaned.address || cleaned.address.length > 240 ||
      !/^(?:\d{10}|\d{13}|\d{10}-\d{3}|\d{12})$/.test(cleaned.taxId)) return;
  return cleaned;
}

export const taxPeriods = ['lastMonth', 'month', 'taxLastQuarter', 'taxThisYear', 'custom'] as const;
export type TaxPeriod = typeof taxPeriods[number];
export function taxDates(period: TaxPeriod, today: string, customDates: [string, string]): [string, string] {
  if (period === 'custom') return customDates;
  const year = today.slice(0, 4);
  if (period === 'taxThisYear') return [year + '-01-01', today];
  if (period === 'taxLastQuarter') {
    const quarterStartMonth = Math.floor((Number(today.slice(5, 7)) - 1) / 3) * 3;
    const current = new Date(Date.UTC(Number(year), quarterStartMonth, 1, 12));
    const prior = new Date(Date.UTC(Number(year), quarterStartMonth - 3, 1, 12));
    return [prior.toISOString().slice(0, 10), offsetDay(current.toISOString().slice(0, 10), -1)];
  }
  return dateRange(period, today);
}

export function validTaxDates([start, end]: readonly [string, string], today: string) {
  function isDate(day: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const parsed = new Date(day + 'T12:00:00Z');
    return Number.isFinite(parsed.valueOf()) && parsed.toISOString().startsWith(day);
  }
  return start <= end && end <= today && isDate(start) && isDate(end);
}

export type TaxScope = { type: 'account' } | { type: 'location'; id: string } | { type: 'machines'; ids: string[] };

export function vietnamTaxReport({ machines, transactions, locations }: {
  machines: Machine[]; transactions: Transaction[]; locations: readonly BusinessLocation[];
}, scope: TaxScope, dates: [string, string]) {
  const [start, end] = dates;
  const selectedIds = new Set(scope.type === 'machines' ? scope.ids : []);
  const selected = machines.filter(machine => machine.currency === 'VND' && (
    scope.type === 'account' || (scope.type === 'location' ? machine.location === scope.id : selectedIds.has(machine.id))
  ));
  const locationNames = new Map(locations.map(location => [location.id, location.name]));
  const selectedMachines = new Map(selected.map(machine => [machine.id, machine]));
  const rowsByMachine = new Map<string, Transaction[]>();
  const rowsByProduct = new Map<Kind, Transaction[]>();
  selected.forEach(machine => rowsByProduct.set(machine.kind, []));
  const entries = transactions.flatMap(row => {
    const machine = selectedMachines.get(row.machineId);
    if (!machine || row.currency !== 'VND' || row.day < start || row.day > end) return [];
    const byMachine = rowsByMachine.get(machine.id) ?? [];
    byMachine.push(row);
    rowsByMachine.set(machine.id, byMachine);
    rowsByProduct.get(machine.kind)?.push(row);
    return [{ row, machine, location: locationNames.get(machine.location ?? '') ?? '' }];
  });
  return {
    start, end, entries, summary: total(entries.map(entry => entry.row)),
    products: [...rowsByProduct].map(([kind, rows]) => ({ kind, ...total(rows) })),
    machines: selected.map(machine => ({ machine, ...total(rowsByMachine.get(machine.id) ?? []) })),
  };
}

export type VietnamTaxReport = ReturnType<typeof vietnamTaxReport>;

export function taxTransactionsCsv(report: VietnamTaxReport, productName: (kind: Kind) => string) {
  const headers = ['Ngày', 'Giờ (UTC+07:00)', 'Mã giao dịch', 'Mã máy', 'Nhóm sản phẩm', 'Địa điểm',
    'Phương thức', 'Số lượng', 'Doanh thu ghi nhận (VND)', 'Nguồn dữ liệu'];
  const data = report.entries.map(({ row, machine, location }) => [
    ...[row.day, row.time, row.id, machine.id, productName(machine.kind), location,
      row.payment === 'cash' ? 'Tiền mặt' : 'Điện tử'].map(csvText),
    row.quantity, row.gross, csvText('Dữ liệu mô phỏng'),
  ].join(','));
  return '\uFEFF' + [headers.map(csvText).join(','), ...data].join('\r\n') + '\r\n';
}
