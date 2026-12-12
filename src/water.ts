import type { Machine, Market, WaterProfile, WaterSettings } from './models.ts';
import { markets } from './markets.ts';
import { canEditMachinePrice, previewVendingControls, vendingControlChanges, vendingStatus, type TankReading } from './vending.ts';

export type WaterMachine = Machine & { water: WaterProfile };

export function isWaterMachine(machine: Machine): machine is WaterMachine {
  return machine.kind === 'water' && machine.water !== undefined;
}

export function marketWaterSettings(machine: WaterMachine, market: Market, saved?: WaterSettings): WaterSettings {
  const policy = markets[market];
  const settings = saved ?? { ...machine.water.defaults, pricePerLitre: policy.defaultPrice };
  return policy.revenueSplit ? settings : { ...settings, recipients: [] };
}

export function previewWaterSettings(machine: WaterMachine, market: Market, saved?: WaterSettings) {
  const settings = marketWaterSettings(machine, market, saved);
  return previewVendingControls(machine, { ...settings, pricePerLitre: machine.preview?.price ?? settings.pricePerLitre });
}

export function migrateCambodiaWaterSettings(machine: WaterMachine, settings: WaterSettings): WaterSettings {
  // These two machines stored USD prices before water settings became market-specific.
  return machine.id === 'SW-TK001' || machine.id === 'SW-BK012'
    ? { ...settings, pricePerLitre: markets.KH.defaultPrice }
    : settings;
}

export function waterStatus(machine: WaterMachine, settings: WaterSettings, tank: TankReading) {
  const status = vendingStatus(machine, settings, tank);
  if (status === 'tankEmpty') return 'waterEmpty';
  return status === 'available' ? 'waterAvailable' : status;
}

export function parseFixedValue(input: string, decimals: 0 | 2): number | null {
  const trimmed = input.trim();
  const pattern = decimals === 0 ? /^\d+$/ : /^(?:\d+|\d*\.\d{1,2})$/;
  if (!pattern.test(trimmed)) return null;
  const [whole, fraction = ''] = trimmed.split('.');
  const value = Number(whole) * (10 ** decimals) + Number(fraction.padEnd(decimals, '0'));
  return Number.isSafeInteger(value) ? value : null;
}

export function saveWaterControls(machine: WaterMachine, settings: WaterSettings,
  draft: Omit<WaterSettings, 'recipients'>, recipientId?: string): WaterSettings | null {
  if (recipientId !== undefined || !machine.water.ownerCanEditSettings) return null;
  const pricePerLitre = canEditMachinePrice(machine) ? draft.pricePerLitre : settings.pricePerLitre;
  const controls = vendingControlChanges(machine, settings, draft, pricePerLitre);
  return controls && { ...settings, ...controls, pricePerLitre };
}
