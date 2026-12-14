import { devices, kits, type Device, type Template } from './portfolio.ts';
import type { Inquiry } from './workspaces.ts';

export const businessChoices = [
  'water',
  'ice',
  'wash',
  'cafe',
  'ev',
  'car',
  'petrol',
  'parking',
  'custom',
] as const satisfies readonly Template[];
export type PlanBusiness = (typeof businessChoices)[number];
export type PlanDevice = Device | 'powerMeter' | 'waterMeter' | 'condom';
export type PlanCounts = Partial<Record<PlanDevice, number>>;
export type PlanLine = { device: PlanDevice; quantity: number };

export function planBusiness(id: string) {
  if (id === 'home') return 'custom';
  return businessChoices.find((k) => k === id);
}

export function machineOptions(k: PlanBusiness) {
  const main: PlanDevice[] = k === 'custom' ? [...devices, 'condom', 'powerMeter', 'waterMeter'] : [...kits[k]];
  const extra = (k === 'custom' ? [] : ([...devices, 'condom'] as PlanDevice[])).filter((d) => !main.includes(d));
  return { main, extra };
}

export function preset(k: Template, tier: 0 | 1 | 2): PlanCounts {
  const size = (k === 'wash' ? [3, 6, 10] : [1, 2, 4])[tier];
  return Object.fromEntries(kits[k].map((d, i) => [d, i === 0 || d === 'dryer' ? size : i <= tier + 1 ? 1 : 0]));
}

export function selectedMachines(k: PlanBusiness, counts: PlanCounts): PlanLine[] {
  const { main, extra } = machineOptions(k);
  return [...main, ...extra].flatMap((device) => {
    const quantity = counts[device] ?? 0;
    return Number.isInteger(quantity) && quantity > 0 && quantity <= 100 ? [{ device, quantity }] : [];
  });
}

export function consultation(product: PlanBusiness, counts: PlanCounts, note: string, day: string): Inquiry {
  const machines = selectedMachines(product, counts);
  if (!machines.length) throw new Error('Choose at least one machine');
  return {
    id: crypto.randomUUID(),
    type: 'consult',
    product,
    day,
    closed: false,
    machines,
    quantity: machines.reduce((n, line) => n + line.quantity, 0),
    note: note.trim().slice(0, 300),
  };
}
