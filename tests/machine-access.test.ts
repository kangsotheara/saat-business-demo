import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo } from '../src/data.ts';
import { demoUsers, findDemoUser } from '../src/demo-users.ts';
import {
  canManageMachine, machineRole, machineRouteAllowed, ownerTransactions, ownsMachine, updateMachineTeam,
} from '../src/machine-access.ts';
import { defaultState, saveMachineOperationSchedule, setMachineOperation, switchMarket } from '../src/service.ts';

const { machines, transactions } = createDemo('2026-12-12');
const owner = machines.find(ownsMachine)!;
const manager = machines.find(machine => machineRole(machine) === 'manager')!;
const viewer = machines.find(machine => machineRole(machine) === 'viewer')!;
const [dara, sreypov, sokha] = demoUsers;

test('owners confirm the user found by phone and can assign several viewers and a single manager', () => {
  assert.equal(findDemoUser('000-000-0001'), dara);
  assert.equal(findDemoUser('contact 0000000001'), undefined);
  let teams = updateMachineTeam({}, 'KH', owner, { type: 'grant', role: 'viewer', userId: sreypov.id });
  teams = updateMachineTeam(teams, 'KH', owner, { type: 'grant', role: 'viewer', userId: sokha.id });
  teams = updateMachineTeam(teams, 'KH', owner, { type: 'grant', role: 'manager', userId: dara.id });
  assert.deepEqual(teams.KH?.[owner.id], { managerId: dara.id, viewerIds: [sreypov.id, sokha.id] });
  assert.equal(updateMachineTeam(teams, 'KH', owner, { type: 'grant', role: 'viewer', userId: dara.id }), teams);
  assert.equal(updateMachineTeam(teams, 'KH', owner, { type: 'grant', role: 'viewer', userId: 'unknown' }), teams);
  assert.equal(updateMachineTeam(teams, 'KH', owner, { type: 'grant', role: 'manager', userId: sreypov.id, currentManagerId: dara.id }), teams);
});

test('manager replacement checks the existing assignment and leaves viewers assigned', () => {
  let teams = updateMachineTeam({}, 'KH', owner, { type: 'grant', role: 'manager', userId: dara.id });
  teams = updateMachineTeam(teams, 'KH', owner, { type: 'grant', role: 'viewer', userId: sokha.id });
  const grant = { type: 'grant', role: 'manager', userId: sreypov.id } as const;
  assert.equal(updateMachineTeam(teams, 'KH', owner, grant), teams);
  const replaced = updateMachineTeam(teams, 'KH', owner, { ...grant, currentManagerId: dara.id });
  assert.deepEqual(replaced.KH?.[owner.id], { managerId: sreypov.id, viewerIds: [sokha.id] });
  const removed = updateMachineTeam(replaced, 'KH', owner, { type: 'revoke', role: 'manager', userId: sreypov.id });
  assert.deepEqual(removed.KH?.[owner.id], { viewerIds: [sokha.id] });
  const switched = switchMarket({ ...defaultState, machineTeamsByMarket: removed }, 'VN');
  assert.equal(switched.machineTeamsByMarket.VN, undefined);
  assert.deepEqual(switched.machineTeamsByMarket.KH, removed.KH);
});

test('managers can change operation and viewers cannot use settings or service routes', () => {
  assert.equal(canManageMachine(manager), true);
  assert.equal(canManageMachine(viewer), false);
  assert.equal(machineRouteAllowed('machine-settings/' + manager.id, machines), true);
  assert.equal(machineRouteAllowed('team/' + manager.id, machines), false);
  assert.equal(machineRouteAllowed('machine-settings/' + manager.id + '/' + dara.id, machines), false);
  assert.equal(machineRouteAllowed('team/' + owner.id, machines), true);
  for (const route of ['machine-settings/', 'machine-cooling/', 'machine-noodle/', 'service/new/', 'service/machine/']) {
    assert.equal(machineRouteAllowed(route + viewer.id, machines), false);
  }
  assert.equal(machineRouteAllowed('machine-performance/' + viewer.id, machines), true);
  assert.equal(updateMachineTeam(defaultState.machineTeamsByMarket, 'KH', manager, {
    type: 'grant', role: 'viewer', userId: dara.id,
  }), defaultState.machineTeamsByMarket);

  assert.notEqual(setMachineOperation(defaultState, manager, false), defaultState);
  assert.equal(setMachineOperation(defaultState, viewer, false), defaultState);
  const schedule = { hours: { on: '08:00', off: '17:00' }, closedDays: [] };
  assert.notEqual(saveMachineOperationSchedule(defaultState, manager, schedule), defaultState);
  assert.equal(saveMachineOperationSchedule(defaultState, viewer, schedule), defaultState);
});

test('wallet and owner report input excludes sales from machines shared with the account', () => {
  const ownedSales = ownerTransactions(transactions, machines);
  assert.ok(transactions.some(row => row.machineId === manager.id));
  assert.ok(transactions.some(row => row.machineId === viewer.id));
  assert.ok(ownedSales.some(row => row.machineId === owner.id));
  assert.ok(ownedSales.every(row => row.machineId !== manager.id && row.machineId !== viewer.id));
});
