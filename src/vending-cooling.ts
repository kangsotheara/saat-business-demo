import type { VendingActivity } from './coffee-noodle.ts';
import type { Machine } from './models.ts';
import { validOperationSchedule, withinOperationHours, type OperationHours, type OperationSchedule, type OperationTime } from './operation-schedule.ts';

export const coolingModes = ['off', 'on', 'scheduled'] as const;
export type CoolingMode = typeof coolingModes[number];
export type CoolingSchedule = OperationSchedule & { hours: OperationHours };

export interface CoolingSettings {
  mode: CoolingMode;
  schedule?: CoolingSchedule;
}

export function hasVendingCooling(machine: Machine) {
  return machine.kind === 'snack' && machine.fullSizeVending?.cooling === true;
}

export function machineCoolingSettings(activity: VendingActivity, machine: Machine): CoolingSettings {
  return activity.cooling?.[machine.id] ?? { mode: 'off' };
}

export function validCoolingSchedule(schedule: unknown): schedule is CoolingSchedule {
  return validOperationSchedule(schedule) && schedule.hours !== null && schedule.closedDays.length < 7;
}

export function vendingCoolingStatus(machine: Machine, settings: CoolingSettings, time: OperationTime): 'on' | 'off' | 'unknown' {
  if (!hasVendingCooling(machine) || machine.status !== 'online') return 'unknown';
  if (settings.mode !== 'scheduled') return settings.mode;
  if (!validCoolingSchedule(settings.schedule)) return 'unknown';
  return withinOperationHours(settings.schedule, time) ? 'on' : 'off';
}

export function setCoolingMode(activity: VendingActivity, machine: Machine, mode: CoolingMode): VendingActivity {
  const current = machineCoolingSettings(activity, machine);
  if (!hasVendingCooling(machine) || machine.status !== 'online' || mode === current.mode ||
      (mode === 'scheduled' && !validCoolingSchedule(current.schedule))) return activity;
  return { ...activity, cooling: { ...activity.cooling, [machine.id]: { ...current, mode } } };
}

export function saveCoolingSchedule(activity: VendingActivity, machine: Machine, schedule: CoolingSchedule): VendingActivity {
  if (!hasVendingCooling(machine) || machine.status !== 'online' || !validCoolingSchedule(schedule)) return activity;
  return { ...activity, cooling: { ...activity.cooling, [machine.id]: { mode: 'scheduled', schedule } } };
}
