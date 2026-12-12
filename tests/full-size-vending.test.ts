import assert from 'node:assert/strict';
import test from 'node:test';
import { vendingChannelNumbers, saveChannelProduct, setChannelStock } from '../src/channel-vending.ts';
import { emptyVendingActivity, restoreVendingActivity } from '../src/coffee-noodle.ts';
import { createDemo } from '../src/data.ts';
import { machineOperatingState, defaultState, saveMachineOperationSchedule, setMachineOperation } from '../src/service.ts';
import { machineCoolingSettings, saveCoolingSchedule, setCoolingMode, validCoolingSchedule, vendingCoolingStatus } from '../src/vending-cooling.ts';

const machine = createDemo('2026-12-12').machines.find(item => item.id === 'VM-AE008')!;
const mini = createDemo('2026-12-12').machines.find(item => item.id === 'MV-AE015')!;
const item = { id: 'chips', name: 'Potato chips', price: 4000, discountPrice: 3500 };

test('full-size vending gets its channel count from its platform profile and shares per-channel stock controls', () => {
  assert.equal(vendingChannelNumbers(machine).length, 24);
  assert.equal(vendingChannelNumbers({ ...machine, fullSizeVending: { channelCount: 36, cooling: true } }).length, 36);
  assert.deepEqual(vendingChannelNumbers({ ...machine, fullSizeVending: undefined }), []);
  const channels = saveChannelProduct(machine, {}, 24, item);
  const filled = setChannelStock(machine, channels, 24, 17);
  assert.equal(filled[24]?.stock, 17);
  assert.equal(filled[24]?.product?.price, 4000);
  assert.equal(saveChannelProduct(machine, filled, 25, item), filled);
  assert.equal(saveChannelProduct(machine, filled, 24, null), filled);
});

test('renaming channel inventory preserves previously saved Mini Vending stock', () => {
  const channels = setChannelStock(mini, saveChannelProduct(mini, {}, 8, item), 8, 5);
  const activity = restoreVendingActivity({ ...emptyVendingActivity, miniChannels: { [mini.id]: channels } }, 'KH');
  assert.deepEqual(activity.channelInventory?.[mini.id], channels);
  assert.deepEqual(restoreVendingActivity(activity, 'KH').channelInventory?.[mini.id], channels);
});

test('cooling runs independently of vending operation and its schedule', () => {
  const mondayNoon = { weekday: 'mon', minute: 720 } as const;
  const mondayEvening = { weekday: 'mon', minute: 1230 } as const;
  const schedule = { hours: { on: '10:00', off: '18:00' }, closedDays: [] };
  const vendingHours = saveMachineOperationSchedule(defaultState, machine, { hours: { on: '17:00', off: '22:00' }, closedDays: [] });
  const cooling = saveCoolingSchedule(emptyVendingActivity, machine, schedule);
  const configured = { ...vendingHours, vendingByMarket: { KH: cooling } };
  assert.equal(machineOperatingState(configured, machine, mondayNoon), 'operationScheduleOff');
  assert.equal(vendingCoolingStatus(machine, machineCoolingSettings(cooling, machine), mondayNoon), 'on');
  assert.equal(machineOperatingState(configured, machine, mondayEvening), 'operationOn');
  assert.equal(vendingCoolingStatus(machine, machineCoolingSettings(cooling, machine), mondayEvening), 'off');
  const paused = setMachineOperation(configured, machine, false);
  assert.equal(machineOperatingState(paused, machine, mondayNoon), 'operationOff');
  assert.equal(vendingCoolingStatus(machine, machineCoolingSettings(paused.vendingByMarket.KH!, machine), mondayNoon), 'on');
});

test('manual cooling preserves overnight schedules and offline machines reject setting changes', () => {
  const schedule = { hours: { on: '22:00', off: '06:00' }, closedDays: ['sun' as const] };
  const earlyTuesday = { weekday: 'tue', minute: 10 } as const;
  const earlySunday = { weekday: 'sun', minute: 10 } as const;
  assert.equal(setCoolingMode(emptyVendingActivity, machine, 'scheduled'), emptyVendingActivity);
  const scheduled = saveCoolingSchedule(emptyVendingActivity, machine, schedule);
  assert.equal(vendingCoolingStatus(machine, machineCoolingSettings(scheduled, machine), earlyTuesday), 'on');
  assert.equal(vendingCoolingStatus(machine, machineCoolingSettings(scheduled, machine), earlySunday), 'off');
  const manual = setCoolingMode(scheduled, machine, 'off');
  assert.equal(vendingCoolingStatus(machine, machineCoolingSettings(manual, machine), earlyTuesday), 'off');
  const reloaded = restoreVendingActivity(manual, 'KH');
  assert.equal(machineCoolingSettings(setCoolingMode(reloaded, machine, 'scheduled'), machine).schedule, schedule);
  const offline = { ...machine, status: 'offline' } as const;
  assert.equal(vendingCoolingStatus(offline, machineCoolingSettings(scheduled, offline), earlyTuesday), 'unknown');
  assert.equal(setCoolingMode(scheduled, offline, 'on'), scheduled);
  assert.equal(saveCoolingSchedule(scheduled, mini, schedule), scheduled);
  assert.equal(validCoolingSchedule({ ...schedule, hours: { on: '08:00', off: '08:00' } }), false);
  assert.equal(validCoolingSchedule({ ...schedule, closedDays: ['mon','tue','wed','thu','fri','sat','sun'] }), false);
});
