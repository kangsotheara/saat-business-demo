import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultState, switchMarket, trialState, type DemoState } from '../src/service.ts';
import { consultation } from '../src/setup-plan.ts';
import { equipmentRequest } from '../src/equipment.ts';
import {
  agentInbox,
  appointment,
  appointmentDelay,
  consultationsForOwner,
  finishAppointment,
  personalAgent,
  requestAgent,
  reviewConsultation,
  sendConsultation,
} from '../src/sales-agent.ts';
import { salesCopy } from '../src/sales-copy.ts';
import { tr } from '../src/i18n.ts';
import { resolveRoute, scopedPath } from '../src/workspaces.ts';

const start = 20000;
const assign = (s: DemoState) => finishAppointment(requestAgent(s, start), start + appointmentDelay);
const day = '2026-12-14';

test('Profile appointment is idempotent and survives reload, edits and business changes', () => {
  const pending = requestAgent(defaultState, start);
  assert.equal(requestAgent(pending, start + 1), pending);
  assert.equal(personalAgent(pending), undefined);
  assert.equal(finishAppointment(pending, start + appointmentDelay - 1), pending);
  const assigned = finishAppointment(JSON.parse(JSON.stringify(pending)), start + appointmentDelay);
  const agent = personalAgent(assigned)!;
  assert.ok(agent);
  assert.equal(requestAgent(assigned, start + appointmentDelay + 5), assigned);
  assert.equal(assigned.salesAppointments?.length, 1);
  assert.equal(
    personalAgent({ ...assigned, ownerName: 'New name', ownerPhone: '0000000001', businessName: 'New' }),
    agent,
  );
  assert.equal(scopedPath('sales-agent', 'wash'), 'wash/sales-agent');
  assert.equal(resolveRoute('sales-agent', { enabled: ['ev'], primary: 'ev' }), 'ev/sales-agent');
});

test('Both consultation paths reach the assigned inbox with all original quantities and site', () => {
  const appointed = assign(defaultState);
  const equipment = equipmentRequest('coffee', 2, 'Lobby', day);
  const planner = consultation('wash', { wash: 2, dryer: 3, detergent: 1 }, 'Branch', day);
  const sent = sendConsultation(sendConsultation(appointed, equipment, start), planner, start + 1);
  assert.equal(sendConsultation(sent, planner, start + 2), sent);
  assert.equal(sent.salesAppointments?.length, 1);
  const inbox = agentInbox(sent);
  assert.deepEqual(
    inbox.map((r) => r.id),
    [planner.id, equipment.id],
  );
  assert.deepEqual(
    inbox.map((r) => r.quantity),
    [6, 2],
  );
  assert.deepEqual(
    inbox.map((r) => r.note),
    ['Branch', 'Lobby'],
  );
  assert.ok(inbox.every((r) => r.routing?.agentId === personalAgent(appointed)?.id));
  const read = reviewConsultation(sent, equipment.id);
  assert.equal(consultationsForOwner(read)[1].routing?.reviewed, true);
  assert.equal(consultationsForOwner(read)[0].routing?.reviewed, undefined);
  assert.equal(reviewConsultation(read, equipment.id), read);
});

test('The first consultation requests an agent and only open queued items are forwarded', () => {
  const one = equipmentRequest('water', 1, '', day);
  const two = equipmentRequest('ice', 1, '', day);
  const pending = sendConsultation(sendConsultation(defaultState, one, start), two, start + 1);
  assert.equal(appointment(pending)?.requestedAt, start);
  assert.deepEqual(agentInbox(pending), []);
  const legacy = equipmentRequest('coffee', 1, 'old', day);
  const items = consultationsForOwner(pending).map((r) => (r.id === one.id ? { ...r, closed: true } : r));
  const done = finishAppointment({ ...pending, inquiries: { KH: [legacy, ...items] } }, start + appointmentDelay);
  assert.deepEqual(
    agentInbox(done).map((r) => r.id),
    [two.id],
  );
  assert.equal(consultationsForOwner(done)[0].routing, undefined);
  assert.equal(consultationsForOwner(done)[2].routing?.agentId, undefined);
  assert.equal(finishAppointment(done, start + 50000), done);
});

test('Owners and markets cannot share assignments, open requests or reviews', () => {
  const inquiry = equipmentRequest('ev', 2, 'test', day);
  const original = sendConsultation(assign(defaultState), inquiry, start);
  const other = { ...original, salesOwnerId: 'other' };
  assert.equal(appointment(other), undefined);
  assert.deepEqual(consultationsForOwner(other), []);
  assert.deepEqual(agentInbox(assign(other)), []);
  assert.equal(reviewConsultation(other, inquiry.id), other);
  const abroad = switchMarket(original, 'VN');
  assert.equal(personalAgent(abroad), undefined);
  assert.deepEqual(agentInbox(assign(abroad)), []);
  assert.equal(agentInbox(switchMarket(assign(abroad), 'KH'))[0].id, inquiry.id);
});

test('Each market shows the local contact channels and translated labels', () => {
  for (const [market, expected] of Object.entries({
    KH: ['Telegram', 'Facebook'],
    VN: ['Zalo'],
    LA: ['WhatsApp'],
  })) {
    const s = trialState('?trial=1&try=agent&market=' + market)!;
    const a = personalAgent(s)!;
    assert.deepEqual(
      a.social.map((v) => v.network),
      expected,
    );
    assert.ok(a.phones.length === 3 && a.address && a.social.every((c) => c.value));
  }
  for (const key of Object.keys(salesCopy))
    for (const lang of ['en', 'km', 'vi', 'lo'] as const) assert.notEqual(tr(lang, key), key);
  assert.equal(personalAgent(trialState('?trial=1&try=first')!), undefined);
});
