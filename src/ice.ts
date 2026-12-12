import type { IceProfile, IceSettings, Machine, Market } from './models.ts';
import { canEditMachinePrice, vendingControlChanges, vendingStatus, type TankReading } from './vending.ts';

export type IceMachine = Machine & { ice: IceProfile };

export function isIceMachine(machine: Machine): machine is IceMachine {
  return machine.kind === 'ice' && machine.ice !== undefined;
}

export function iceStatus(machine: IceMachine, settings: IceSettings, tank: TankReading) {
  const status = vendingStatus(machine, settings, tank);
  if (status === 'tankEmpty') return 'iceEmpty';
  return status === 'available' ? 'iceAvailable' : status;
}

export function saveIceControls(machine: IceMachine, saved: IceSettings, draft: IceSettings) {
  const pricePerKg = canEditMachinePrice(machine) ? draft.pricePerKg : saved.pricePerKg;
  const controls = vendingControlChanges(machine, saved, draft, pricePerKg);
  return controls && { ...controls, pricePerKg };
}

export function iceSettingsForCurrency(machine: IceMachine, market: Market, settings = machine.ice.defaults) {
  // This cabinet was previously configured in USD for the Cambodia demo.
  const sourceCurrency = settings.priceCurrency ?? (market === 'KH' && machine.id === 'SI-CM002' ? 'USD' : machine.currency);
  return sourceCurrency === machine.currency ? settings : { ...settings, pricePerKg: machine.ice.defaults.pricePerKg };
}
