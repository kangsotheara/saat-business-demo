import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo } from '../src/data.ts';
import { iceSettingsForCurrency, iceStatus, isIceMachine, saveIceControls } from '../src/ice.ts';
import { filterDueStatus, machineTransactions } from '../src/machine-sales.ts';
import { defaultState, machineLocationOverride, switchMarket } from '../src/service.ts';
import { demoTankTelemetry } from '../src/vending.ts';

const today = '2026-12-11';
const data = createDemo(today);
const ice = data.machines.find(item => item.id === 'SI-CM002');
const offline = data.machines.find(item => item.id === 'SI-RK009');
assert.ok(ice && isIceMachine(ice));
assert.ok(offline && isIceMachine(offline));

test('ice selling status follows operation and online state and retains settings when offline', () => {
  const saved = ice.ice.defaults;
  const draft = { pricePerKg: 75, locationName: '  Front counter  ', operationEnabled: false };
  const updated = saveIceControls(ice, saved, draft);
  assert.deepEqual(updated, { ...draft, locationName: 'Front counter' });
  assert.equal(iceStatus(ice, saved, 'fullEnough'), 'iceAvailable');
  assert.equal(iceStatus(ice, saved, 'empty'), 'iceEmpty');
  assert.equal(iceStatus(ice, saved, 'unknown'), 'tankUnknown');
  assert.equal(iceStatus(ice, updated!, 'fullEnough'), 'operationOff');
  assert.equal(iceStatus(offline, saved, 'fullEnough'), 'offline');
  assert.deepEqual(saveIceControls(offline, offline.ice.defaults, draft), { ...offline.ice.defaults, locationName: 'Front counter' });
  assert.deepEqual(demoTankTelemetry(offline, 10), { tank: 'unknown' });
  assert.deepEqual(demoTankTelemetry(ice, 80), { tank: 'empty', temperature: 4.6 });
  assert.equal(saveIceControls(ice, saved, { ...draft, pricePerKg: 0 }), null);
  assert.equal(saveIceControls(ice, saved, { ...draft, pricePerKg: 1.5 }), null);
});

test('ice filter schedules match water stages and ice sales use the machine tariff and currency', () => {
  const water = data.machines.find(item => item.water);
  assert.deepEqual(ice.ice.filters.map(stage => stage.name), water?.water?.filters.map(stage => stage.name));
  assert.ok(ice.ice.filters.every(stage => stage.replaced < stage.due));
  assert.equal(filterDueStatus(ice.ice.filters[0].due, today), 'filterDueSoon');
  assert.equal(filterDueStatus(offline.ice.filters[0].due, today), 'filterOverdue');
  assert.equal(ice.uptime, undefined);
  for (const market of ['KH', 'VN', 'LA'] as const) {
    const preview = createDemo(today, 'normal', market);
    const machine = preview.machines.find(item => item.id === ice.id);
    assert.ok(machine && isIceMachine(machine));
    const rows = machineTransactions(preview.transactions, machine, today);
    assert.ok(rows.some(row => row.day === today && row.quantity > 0));
    assert.ok(rows.every(row => row.gross === row.quantity * machine.ice.defaults.pricePerKg));
  }
});

test('an ice machine location label belongs to one market and leaves its business assignment intact', () => {
  const state = { ...defaultState, iceSettingsByMarket: { KH: { [ice.id]: { ...ice.ice.defaults, locationName: 'Front counter' } } } };
  assert.equal(machineLocationOverride(state, ice), 'Front counter');
  assert.equal(machineLocationOverride(switchMarket(state, 'VN'), ice), undefined);
  assert.equal(ice.location, 'chip');
});

test('Cambodia ice resets an old USD tariff without losing machine settings', () => {
  assert.equal(ice.currency, 'KHR');
  const old = { pricePerKg: 75, operationEnabled: false, locationName: 'Front counter' };
  const next = iceSettingsForCurrency(ice, 'KH', old);
  assert.deepEqual(next, { ...old, pricePerKg: ice.ice.defaults.pricePerKg });
  const saved = { ...old, pricePerKg: 2600, priceCurrency: 'KHR' } as const;
  assert.equal(iceSettingsForCurrency(ice, 'KH', saved), saved);
  const local = { ...old, pricePerKg: 2700 };
  assert.equal(iceSettingsForCurrency(offline, 'KH', local), local);
});
