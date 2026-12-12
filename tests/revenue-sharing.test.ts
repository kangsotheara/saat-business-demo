import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo } from '../src/data.ts';
import { configuredEvPrice, defaultEvPrice, demoEvTelemetry, evSessionRevenue, saveEvTariff } from '../src/ev.ts';
import { defaultPaymentGatewaySettings, setMachineGateway } from '../src/payment-gateways.ts';
import { changeRevenueRecipients, findRevenueUser, notifySplitRecipient } from '../src/revenue-sharing.ts';
import { defaultState, machineRevenueRecipients, switchMarket } from '../src/service.ts';

const today = '2026-12-11';
const { machines } = createDemo(today);
const charger = machines.find(machine => machine.kind === 'ev')!;
const recipient = { userId: 'demo-sreypov', basisPoints: 1000 };

test('every Cambodia machine supports eligible recipients when the active gateway is Asia Wei Luy', () => {
  for (const machine of machines) {
    const settings = setMachineGateway(defaultPaymentGatewaySettings, machine.id, 'asia-weiluy');
    assert.deepEqual(changeRevenueRecipients(machine, [], recipient, 'KH', settings).recipients, [recipient]);
    assert.equal(changeRevenueRecipients(machine, [], recipient, 'KH', defaultPaymentGatewaySettings).error, 'splitOwnerNeedsAsia');
    assert.equal(changeRevenueRecipients(machine, [], { ...recipient, userId: 'demo-sokha' }, 'KH', settings).error, 'splitRecipientNeedsAsia');
    for (const market of ['VN', 'LA'] as const) {
      assert.equal(changeRevenueRecipients(machine, [], recipient, market, settings).error, 'shareMarketUnavailable');
    }
  }
});

test('shares respect the cap, preserve legacy recipients, and can be removed after changing gateway', () => {
  const water = machines.find(machine => machine.id === 'SW-TK001')!;
  const saved = machineRevenueRecipients(defaultState, water);
  const gateway = setMachineGateway(defaultPaymentGatewaySettings, water.id, 'asia-weiluy');
  assert.equal(saved[0]?.userId, 'demo-dara');
  assert.deepEqual(machineRevenueRecipients(switchMarket(defaultState, 'VN'), water), []);
  assert.equal(changeRevenueRecipients(water, saved, { ...recipient, basisPoints: 1501 }, 'KH', gateway).error, 'splitOverLimit');
  const result = changeRevenueRecipients(water, saved, { ...recipient, basisPoints: 1500 }, 'KH', gateway);
  assert.equal(result.recipients?.length, 2);
  assert.deepEqual(changeRevenueRecipients(water, saved, { userId: 'demo-dara', basisPoints: 0 }, 'KH', defaultPaymentGatewaySettings).recipients, []);
});

test('a failed recipient lookup by eligibility notifies only the matched account and deduplicates retries', () => {
  const user = findRevenueUser('000-000-0003');
  assert.ok(user && !user.asiaWeiLuy);
  assert.equal(findRevenueUser('call 0000000003'), undefined);
  const notice = { machineId: charger.id, owner: 'Demo owner', day: today };
  const inboxes = notifySplitRecipient({}, user.id, notice);
  assert.deepEqual(inboxes, { [user.id]: [notice] });
  assert.equal(notifySplitRecipient(inboxes, user.id, notice), inboxes);
});

test('EV demo telemetry distinguishes connector availability from session state and offline', () => {
  const charging = demoEvTelemetry(charger, 12);
  assert.equal(charging.status, 'evCharging');
  assert.equal(charging.connector, 'evOccupied');
  assert.ok((charging.session?.energy ?? 0) > 0);
  assert.equal(demoEvTelemetry(charger, 2).status, 'evPreparing');
  assert.equal(demoEvTelemetry(charger, 44).status, 'evPausedByVehicle');
  assert.equal(demoEvTelemetry(charger, 50).status, 'evPausedByStation');
  assert.equal(demoEvTelemetry(charger, 64).status, 'evFinishing');
  assert.equal(demoEvTelemetry(charger, 80).status, 'evReady');
  assert.equal(demoEvTelemetry(charger, 92).status, 'evReserved');
  assert.equal(demoEvTelemetry(charger, 105).status, 'evUnavailable');
  assert.equal(demoEvTelemetry(charger, 112).status, 'evFault');
  assert.deepEqual(demoEvTelemetry({ ...charger, status: 'offline' }, 5), { status: 'offline' });
});

test('Cambodia EV sales and tariffs use KHR, with offline price protection and old USD tariff conversion', () => {
  assert.equal(charger.currency, 'KHR');
  assert.equal(defaultEvPrice(charger), 2600);
  assert.equal(configuredEvPrice(charger, 'KH', 82), 3300);
  assert.equal(configuredEvPrice(charger, 'KH', { amount: 3500, currency: 'KHR' }), 3500);
  assert.deepEqual(saveEvTariff(charger, 3500), { amount: 3500, currency: 'KHR' });
  assert.equal(saveEvTariff({ ...charger, status: 'offline' }, 3500), null);
  const sales = createDemo(today).transactions.filter(row => row.machineId === charger.id);
  assert.ok(sales.length > 0 && sales.every(row => row.currency === 'KHR' && row.gross === row.quantity * 2600));
});

test('EV session revenue rises only with delivered energy at the configured local tariff', () => {
  for (const market of ['KH', 'VN', 'LA'] as const) {
    const machine = createDemo(today, 'normal', market).machines.find(item => item.kind === 'ev')!;
    const price = configuredEvPrice(machine, market, { amount: 2700, currency: machine.currency });
    const charge = demoEvTelemetry(machine, 20).session!;
    const later = demoEvTelemetry(machine, 22).session!;
    assert.equal(price, 2700);
    assert.ok(evSessionRevenue(later.energy, price) > evSessionRevenue(charge.energy, price));
    const paused = demoEvTelemetry(machine, 42).session!;
    assert.equal(paused.power, 0);
    assert.equal(demoEvTelemetry(machine, 55).session!.energy, paused.energy);
    assert.equal(demoEvTelemetry(machine, 65).session!.energy, paused.energy);
    assert.equal(demoEvTelemetry(machine, 80).session, undefined);
  }
  assert.equal(evSessionRevenue(1.2346, 2600), 3210);
  assert.equal(evSessionRevenue(1.125, 65), 73);
});

test('a charging preview accumulates energy at the simulated power unless the meter reading is pinned', () => {
  const machine = { ...charger, preview: { chargerState: 'evCharging', power: 7.2 } } as const;
  const first = demoEvTelemetry(machine, 90, true, { previewElapsedSeconds: 0 }).session!;
  const later = demoEvTelemetry(machine, 95, true, { previewElapsedSeconds: 5 }).session!;
  assert.ok(Math.abs(later.energy - first.energy - 0.01) < 1e-9);
  assert.equal(later.seconds - first.seconds, 5);
  const pinned = { ...machine, preview: { ...machine.preview, energy: 4.75 } };
  assert.equal(demoEvTelemetry(pinned, 95, true, { previewElapsedSeconds: 5 }).session!.energy, 4.75);
});

test('an on-demand EV test charge starts at zero, accrues revenue and ends with its final total', () => {
  const getTestCharge = (elapsedSeconds: number, finished = false) => ({ testCharge: { elapsedSeconds, finished } });
  const first = demoEvTelemetry(charger, 85, true, getTestCharge(0));
  const later = demoEvTelemetry(charger, 87, true, getTestCharge(2));
  const ended = demoEvTelemetry(charger, 105, true, getTestCharge(2, true));
  assert.equal(first.status, 'evCharging');
  assert.equal(evSessionRevenue(first.session!.energy, 2600), 0);
  assert.equal(evSessionRevenue(later.session!.energy, 2600), 10);
  assert.equal(ended.status, 'evFinishing');
  assert.equal(ended.session!.power, 0);
  assert.equal(ended.session!.energy, later.session!.energy);
  assert.equal(demoEvTelemetry(charger, 85, false, getTestCharge(0)).session, undefined);
  assert.equal(demoEvTelemetry({ ...charger, status: 'offline' }, 85, true, getTestCharge(0)).session, undefined);
});
