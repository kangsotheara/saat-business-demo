import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo } from '../src/data.ts';
import { localOperationTime, validOperationSchedule, withinOperationHours, type OperationSchedule } from '../src/operation-schedule.ts';
import { defaultState, machineOperatingState, machineOperationSchedule, saveMachineOperationSchedule, setMachineOperation, switchMarket } from '../src/service.ts';

test('daily operation includes the On time and ends exactly at the Off time', () => {
  const schedule = { hours: { on: '08:00', off: '20:00' }, closedDays: ['sun'] } satisfies OperationSchedule;
  assert.equal(withinOperationHours(schedule, { weekday: 'mon', minute: 479 }), false);
  assert.equal(withinOperationHours(schedule, { weekday: 'mon', minute: 480 }), true);
  assert.equal(withinOperationHours(schedule, { weekday: 'mon', minute: 1199 }), true);
  assert.equal(withinOperationHours(schedule, { weekday: 'mon', minute: 1200 }), false);
  assert.equal(withinOperationHours(schedule, { weekday: 'sun', minute: 600 }), false);
  assert.equal(validOperationSchedule({ hours: { on: '08:00', off: '08:00' }, closedDays: [] }), false);
  assert.equal(validOperationSchedule({ hours: { on: '24:00', off: '08:00' }, closedDays: [] }), false);
  assert.equal(validOperationSchedule({ hours: null, closedDays: ['sun', 'sun'] }), false);
});

test('overnight schedules respect closed calendar days and the previous open day', () => {
  const schedule = { hours: { on: '22:00', off: '06:00' }, closedDays: ['sun'] } satisfies OperationSchedule;
  assert.equal(withinOperationHours(schedule, { weekday: 'sat', minute: 1320 }), true);
  assert.equal(withinOperationHours(schedule, { weekday: 'sun', minute: 1 }), false);
  assert.equal(withinOperationHours(schedule, { weekday: 'mon', minute: 1 }), false);
  assert.equal(withinOperationHours(schedule, { weekday: 'mon', minute: 1320 }), true);
  assert.equal(withinOperationHours(schedule, { weekday: 'tue', minute: 359 }), true);
  assert.equal(withinOperationHours(schedule, { weekday: 'tue', minute: 360 }), false);
});

test('UTC midnight conversion follows the machine country across the local weekday boundary', () => {
  for (const market of ['KH', 'VN', 'LA'] as const) {
    assert.deepEqual(localOperationTime(Date.parse('2026-12-13T16:59:59Z'), market), { weekday: 'sun', minute: 1439 });
    assert.deepEqual(localOperationTime(Date.parse('2026-12-13T17:00:00Z'), market), { weekday: 'mon', minute: 0 });
  }
});

test('schedule settings apply per machine and market, with 24-hour reset and manual off precedence', () => {
  const machines = createDemo('2026-12-11').machines;
  const closedSunday = { hours: null, closedDays: ['sun'] } satisfies OperationSchedule;
  const sunday = { weekday: 'sun', minute: 0 } as const;
  const saturday = { weekday: 'sat', minute: 1439 } as const;
  for (const original of machines) {
    const machine = { ...original, delegatedRole: undefined, status: 'online' } as const;
    assert.equal(machineOperatingState(defaultState, machine, sunday), 'operationOn', machine.id);
    const scheduled = saveMachineOperationSchedule(defaultState, machine, closedSunday);
    assert.equal(machineOperatingState(scheduled, machine, sunday), 'operationScheduleOff', machine.id);
    assert.equal(machineOperatingState(scheduled, machine, saturday), 'operationOn', machine.id);
    assert.equal(machineOperatingState(switchMarket(scheduled, 'VN'), machine, sunday), 'operationOn');
    const paused = setMachineOperation(scheduled, machine, false);
    assert.equal(machineOperatingState(paused, machine, saturday), 'operationOff');
    assert.equal(machineOperatingState(paused, machine, sunday), 'operationOff');
    assert.equal(machineOperationSchedule(saveMachineOperationSchedule(scheduled, machine, null), machine.id), undefined);
    assert.equal(saveMachineOperationSchedule(scheduled, { ...machine, status: 'offline' }, null), scheduled);
  }
});
