import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo } from '../src/data.ts';
import { machinePreviewFields } from '../src/developer-preview.ts';
import { demoEvTelemetry } from '../src/ev.ts';
import { isIceMachine } from '../src/ice.ts';
import { isWaterMachine } from '../src/water.ts';
import { defaultState, machineOperationEnabled, setMachineOperation, switchMarket } from '../src/service.ts';
import { vendingStatus } from '../src/vending.ts';

const machines = createDemo('2026-12-11').machines;

test('owners can set operation for every product type, scoped to the machine and country', () => {
  let state = defaultState;
  for (const machine of machines) {
    const online = { ...machine, delegatedRole: undefined, status: 'online' } as const;
    assert.equal(machineOperationEnabled(state, online), true, machine.id);
    state = setMachineOperation(state, online, false);
    assert.equal(machineOperationEnabled(state, online), false, machine.id);
    assert.equal(machineOperationEnabled(switchMarket(state, 'VN'), online), true, machine.id);
    assert.equal(machineOperationEnabled(switchMarket(state, 'LA'), online), true, machine.id);
  }
  const online = { ...machines[0], status: 'online' } as const;
  state = setMachineOperation(state, online, true);
  assert.equal(machineOperationEnabled(state, online), true);
  assert.equal(machineOperationEnabled(state, machines[1]), false);
  assert.equal(setMachineOperation(state, { ...online, status: 'offline' }, false), state);
});

test('saved water and ice states survive the upgrade and can be enabled without changing pricing', () => {
  const water = machines.find(isWaterMachine)!;
  const ice = machines.find(isIceMachine)!;
  const legacy = {
    ...defaultState,
    waterSettingsByMarket: { KH: { [water.id]: { ...water.water.defaults, operationEnabled: false } } },
    iceSettingsByMarket: { KH: { [ice.id]: { ...ice.ice.defaults, operationEnabled: false } } },
  };
  assert.equal(machineOperationEnabled(legacy, water), false);
  assert.equal(machineOperationEnabled(legacy, ice), false);
  const upgraded = setMachineOperation(legacy, { ...water, status: 'online' }, true);
  assert.equal(machineOperationEnabled(upgraded, water), true);
  assert.equal(upgraded.waterSettingsByMarket, legacy.waterSettingsByMarket);
  assert.equal(machineOperationEnabled(upgraded, ice), false);
  assert.equal(vendingStatus(water, { operationEnabled: true, locationName: '' }, 'empty'), 'tankEmpty');
});

test('developer overrides apply across products and disabled EV stations are unavailable', () => {
  for (const machine of machines) {
    const sample = machinePreviewFields({ ...machine, status: 'online' });
    const preview = { ...sample, preview: { ...sample.preview, operation: 'off' } } as const;
    assert.equal(machineOperationEnabled(defaultState, preview), false);
    assert.equal(setMachineOperation(defaultState, preview, true), defaultState);
  }
  const ev = { ...machines.find(machine => machine.kind === 'ev')!, status: 'online' } as const;
  const disabled = setMachineOperation(defaultState, ev, false);
  const enabled = setMachineOperation(disabled, ev, true);
  assert.deepEqual(demoEvTelemetry(ev, 20, machineOperationEnabled(disabled, ev)), { status: 'operationOff', connector: 'evUnavailable' });
  assert.equal(demoEvTelemetry(ev, 20, machineOperationEnabled(enabled, ev)).status, 'evCharging');
  assert.deepEqual(demoEvTelemetry({ ...ev, status: 'offline' }, 20, false), { status: 'offline' });
});
