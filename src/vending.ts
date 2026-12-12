import type { Machine, VendingControls } from './models.ts';

export type TankReading = 'fullEnough' | 'empty' | 'unknown';

export function canEditMachinePrice(machine: Machine) {
  return machine.status === 'online';
}

export function vendingStatus(machine: Machine, settings: VendingControls, tank: TankReading) {
  if (machine.status === 'offline') return 'offline';
  if (!settings.operationEnabled) return 'operationOff';
  if (tank === 'unknown') return 'tankUnknown';
  return tank === 'empty' ? 'tankEmpty' : 'available';
}

export function demoTankTelemetry(machine: Machine, seconds: number): { tank: TankReading; temperature?: number } {
  if (machine.status === 'offline') return { tank: 'unknown' };
  const phase = seconds % 100;
  const forced = machine.preview?.tank;
  const tank = forced && forced !== 'auto' ? forced :
    machine.id === 'SW-CM007' ? 'empty' : phase >= 94 ? 'unknown' : phase >= 75 ? 'empty' : 'fullEnough';
  // The demo supplies the reported presence flag independently from the temperature value.
  const temperature = machine.kind === 'ice' ? machine.preview?.temperature ??
    (tank === 'unknown' ? undefined : tank === 'empty' ? 4.6 : -3.2 - (phase % 4) / 10) : undefined;
  return { tank, temperature };
}

export function previewVendingControls<T extends VendingControls>(machine: Machine, saved: T): T {
  const locationName = machine.preview?.locationName;
  return {
    ...saved,
    locationName: locationName || saved.locationName,
  };
}

export function vendingControlChanges(machine: Machine, saved: VendingControls, draft: VendingControls, price: number): VendingControls | null {
  if (!Number.isSafeInteger(price) || price <= 0 || draft.locationName.length > 80) return null;
  return {
    locationName: draft.locationName.trim(),
    operationEnabled: machine.status === 'online' ? draft.operationEnabled : saved.operationEnabled,
  };
}

export function isVendingPrice(amount: number) {
  return Number.isSafeInteger(amount) && amount > 0 && amount <= 100000000;
}
