import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo, kinds } from '../src/data.ts';
import type { Ticket } from '../src/models.ts';
import { demoTechnicians, isServiceClosed, mergeServiceTickets, serviceCategories, serviceUpdates, updateServiceTicket } from '../src/service-workflow.ts';

const at = '2026-12-11T15:24:00Z';
const pending: Ticket = { id: 'SR-1', machineId: 'EV-AE003', day: '2026-12-11', status: 'pending', category: 'serviceEvConnector' };

test('service categories depend on the selected machine or business scope', () => {
  assert.ok(serviceCategories('water').includes('filterIssue'));
  assert.ok(serviceCategories('ice').includes('serviceTemperature'));
  assert.ok(serviceCategories('ev').includes('serviceEvConnector'));
  assert.ok(!serviceCategories('ev').includes('filterIssue'));
  assert.ok(serviceCategories().includes('serviceBusinessReports'));
  assert.ok(!serviceCategories().includes('serviceEvConnector'));
  assert.ok(kinds.every(kind => serviceCategories(kind).includes('routine')));
});

test('owners and platform can each cancel a pending request and keep its history', () => {
  for (const actor of ['owner', 'platform'] as const) {
    const cancelled = updateServiceTicket(pending, { actor, type: 'cancel' }, at)!;
    assert.equal(cancelled.status, 'cancelled');
    assert.ok(isServiceClosed(cancelled));
    assert.deepEqual(serviceUpdates(cancelled).at(-1), { status: 'cancelled', actor, at });
    assert.equal(updateServiceTicket(cancelled, { actor: 'platform', type: 'accept' }, at), undefined);
  }
  const accepted = updateServiceTicket(pending, { actor: 'platform', type: 'accept' }, at)!;
  for (const actor of ['owner', 'platform'] as const) assert.equal(updateServiceTicket(accepted, { actor, type: 'cancel' }, at), undefined);
});

test('the assigned technician records work and completes with a report after starting', () => {
  const technician = demoTechnicians[0];
  const accepted = updateServiceTicket(pending, { actor: 'platform', type: 'accept' }, at)!;
  const assigned = updateServiceTicket(accepted, { actor: 'platform', type: 'assign', technician }, at)!;
  assert.equal(updateServiceTicket(assigned, { actor: 'owner', type: 'cancel' }, at), undefined);
  assert.equal(updateServiceTicket(assigned, { actor: 'technician', type: 'start', technician: demoTechnicians[1] }, at), undefined);
  assert.equal(updateServiceTicket(assigned, { actor: 'technician', type: 'complete', technician, text: 'Tested the connector' }, at), undefined);
  const inProgress = updateServiceTicket(assigned, { actor: 'technician', type: 'start', technician }, at)!;
  assert.equal(updateServiceTicket(inProgress, { actor: 'technician', type: 'complete', technician, text: ' ' }, at), undefined);
  const complete = updateServiceTicket(inProgress, { actor: 'technician', type: 'complete', technician, text: 'Tested the connector' }, at)!;
  assert.deepEqual(complete.report, { summary: 'Tested the connector', at, channel: 'onsite', author: technician });
  assert.deepEqual(serviceUpdates(complete).map(event => event.status), ['pending', 'accepted', 'assigned', 'repair', 'completed']);
  assert.equal(updateServiceTicket(complete, { actor: 'technician', type: 'complete', technician, text: 'Second report' }, at), undefined);
});

test('online support works without a machine and retains the conversation and report', () => {
  const business = { ...pending, machineId: undefined, category: 'serviceBusinessReports' };
  const accepted = updateServiceTicket(business, { actor: 'platform', type: 'accept' }, at)!;
  const remote = updateServiceTicket(accepted, { actor: 'platform', type: 'online' }, at)!;
  const user = updateServiceTicket(remote, { actor: 'owner', type: 'reply', text: 'I need the export' }, at)!;
  const staff = updateServiceTicket(user, { actor: 'platform', type: 'reply', text: 'The export is available now' }, at)!;
  const completed = updateServiceTicket(staff, { actor: 'platform', type: 'complete', text: 'Recovered the report' }, at)!;
  assert.equal(completed.report?.channel, 'remote');
  assert.deepEqual(completed.messages?.map(message => message.actor), ['owner', 'platform']);
  assert.equal(updateServiceTicket(completed, { actor: 'owner', type: 'reply', text: 'A late reply' }, at), undefined);
});

test('stored progress replaces the matching sample and older requests still have a timeline', () => {
  const samples = createDemo('2026-12-11').tickets;
  const [assigned] = samples;
  const changed = updateServiceTicket(assigned, { actor: 'technician', type: 'start', technician: assigned.technician! }, at)!;
  const combined = mergeServiceTickets([changed], samples);
  assert.equal(combined.length, samples.length);
  assert.equal(combined.find(ticket => ticket.id === assigned.id)?.status, 'repair');
  assert.deepEqual(serviceUpdates(assigned).map(event => event.status), ['pending', 'assigned']);
});
