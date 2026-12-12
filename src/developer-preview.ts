import type { DetergentChannel, DetergentTankReading } from './detergent.ts';
import type { BusinessData, BusinessLocation, Currency, Lang, Machine, Market, Supply } from './models.ts';
import type { PaymentGateway } from './payment-gateways.ts';
import type { TankReading } from './vending.ts';

export const evPreviewStates = ['evReady', 'evPreparing', 'evCharging', 'evPausedByVehicle', 'evPausedByStation',
  'evFinishing', 'evReserved', 'evUnavailable', 'evFault'] as const;
export type EvPreviewState = typeof evPreviewStates[number];

export interface MachineTelemetryPreview {
  price?: number | null;
  priceCurrency?: Currency | null;
  operation?: 'auto' | 'on' | 'off';
  locationName?: string;
  gateway?: PaymentGateway | '';
  tank?: TankReading | 'auto';
  detergentTanks?: Partial<Record<DetergentChannel, DetergentTankReading>>;
  temperature?: number | null;
  chargerState?: EvPreviewState | 'auto';
  power?: number | null;
  energy?: number | null;
  sessionSeconds?: number | null;
}

export type PreviewData = BusinessData & { locations: readonly BusinessLocation[]; supplies: readonly Supply[] };
export const previewGroups = ['machines', 'locations', 'transactions', 'supplies', 'orders', 'tickets', 'alerts', 'account', 'banks', 'withdrawals', 'meterReadings', 'revenueRecipients'] as const;
export type PreviewGroup = typeof previewGroups[number];
export type FieldValue = string | number | boolean | null;
type RecordPatch = Record<string, FieldValue>;
export type PreviewRecord = { id: string };

interface MarketPreview {
  records?: Partial<Record<PreviewGroup, Record<string, RecordPatch>>>;
  text?: Partial<Record<Lang, Record<string, Record<string, string>>>>;
}
export type DeveloperPreviews = Partial<Record<Market, MarketPreview>>;

export function machinePreviewFields(machine: Machine): Machine {
  const common = { locationName: '', gateway: '', operation: 'auto' } as const;
  const vending = { ...common, tank: 'auto', price: null } as const;
  if (machine.kind === 'detergent') return { ...machine, preview: { ...common, detergentTanks: { ...machine.detergentTanks } } };
  if (machine.kind === 'water') return { ...machine, preview: vending };
  if (machine.kind === 'ice') return { ...machine, preview: { ...vending, priceCurrency: null, temperature: null } };
  if (machine.kind === 'ev') return { ...machine, preview: { ...common, price: null, chargerState: 'auto', power: null, energy: null, sessionSeconds: null } };
  return { ...machine, preview: common };
}

export function previewPatch(previews: DeveloperPreviews, market: Market, group: PreviewGroup, id: string) {
  const records = previews[market]?.records?.[group];
  return records && Object.hasOwn(records, id) ? records[id] : undefined;
}

export function setPreviewRecord(previews: DeveloperPreviews, market: Market, group: PreviewGroup, id: string, patch: RecordPatch | null): DeveloperPreviews {
  const current = previews[market] ?? {};
  const groupOverrides = { ...current.records?.[group] };
  if (patch) groupOverrides[id] = patch;
  else delete groupOverrides[id];
  return { ...previews, [market]: { ...current, records: { ...current.records, [group]: groupOverrides } } };
}

export function previewText(previews: DeveloperPreviews, market: Market, lang: Lang, scope: string) {
  return previews[market]?.text?.[lang]?.[scope] ?? {};
}

export function setPreviewText(previews: DeveloperPreviews, market: Market, lang: Lang, scope: string,
  key: string, value: string | undefined): DeveloperPreviews {
  const current = previews[market] ?? {};
  const labels = { ...current.text?.[lang]?.[scope] };
  if (value === undefined) delete labels[key];
  else labels[key] = value;
  return { ...previews, [market]: { ...current, text: { ...current.text, [lang]: { ...current.text?.[lang], [scope]: labels } } } };
}

type Path = Array<string | number>;
export interface PreviewField { path: string; value: FieldValue }
function scalar(value: unknown): value is FieldValue {
  return value === null || typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number';
}

export function previewFields(record: PreviewRecord): PreviewField[] {
  const fields: PreviewField[] = [];
  function visit(value: unknown, path: Path) {
    if (scalar(value)) { fields.push({ path: path.join('.'), value }); return; }
    if (Array.isArray(value)) value.forEach((item, index) => visit(item, [...path, index]));
    else if (value && typeof value === 'object') Object.entries(value).forEach(([key, item]) => {
      if (key !== 'id' && !['__proto__', 'constructor', 'prototype'].includes(key)) visit(item, [...path, key]);
    });
  }
  visit(record, []);
  return fields;
}

function applyField(value: unknown, keys: string[], next: FieldValue): unknown {
  if (!keys.length) return scalar(value) && (value === null || next === null || typeof value === typeof next) ? next : value;
  if (!value || typeof value !== 'object') return value;
  const [key, ...rest] = keys;
  if (['__proto__', 'constructor', 'prototype'].includes(key) || !Object.hasOwn(value, key)) return value;
  if (Array.isArray(value)) {
    const index = Number(key);
    if (!Number.isInteger(index) || index < 0 || index >= value.length) return value;
    const result = [...value];
    result[index] = applyField(value[index], rest, next);
    return result;
  }
  return { ...value, [key]: applyField((value as Record<string, unknown>)[key], rest, next) };
}

export function applyPreviewRecord<T extends PreviewRecord>(record: T, patch?: RecordPatch): T {
  if (!patch) return record;
  let result = record;
  for (const [path, value] of Object.entries(patch)) {
    if (path.split('.').includes('id') || !scalar(value)) continue;
    result = applyField(result, path.split('.'), value) as T;
  }
  return result;
}

export function applyPreviewRecords<T extends PreviewRecord>(items: readonly T[], preview: DeveloperPreviews,
  market: Market, group: PreviewGroup): T[] {
  const groupPatches = preview[market]?.records?.[group];
  return !groupPatches || !Object.keys(groupPatches).length ? items as T[] : items.map(item => applyPreviewRecord(item, groupPatches[item.id]));
}

export function previewRecordCaption(record: PreviewRecord) {
  const item = record as PreviewRecord & {
    name?: string | readonly string[]; day?: string; machineId?: string; code?: string;
  };
  const name = typeof item.name === 'string' ? item.name : item.name?.[0];
  return [item.id, name || item.day || item.code, item.machineId && !item.id.includes(item.machineId) ? item.machineId : undefined].filter(Boolean).join(' · ');
}
