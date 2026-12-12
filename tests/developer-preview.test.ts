import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo } from '../src/data.ts';
import { applyPreviewRecord, applyPreviewRecords, machinePreviewFields, previewText, setPreviewRecord, setPreviewText } from '../src/developer-preview.ts';
import { demoEvTelemetry } from '../src/ev.ts';
import { applyPreviewAccount, defaultState, machineMeterReadings, machineRevenueRecipients, switchMarket } from '../src/service.ts';
import { demoTankTelemetry, vendingStatus } from '../src/vending.ts';

test('record edits preserve identity, update nested fields and remain in the selected country', () => {
  const source = { id: 'same', name: 'Original', details: [{ amount: 12, ready: true }] };
  const patch = { id: 'different', name: 'Preview', 'details.0.amount': 0, 'details.0.ready': false, 'details.0.missing': 8 };
  const preview = setPreviewRecord({}, 'KH', 'machines', source.id, patch);
  assert.deepEqual(applyPreviewRecords([source], preview, 'KH', 'machines'), [
    { id: 'same', name: 'Preview', details: [{ amount: 0, ready: false }] },
  ]);
  assert.equal(source.details[0].amount, 12);
  assert.equal(applyPreviewRecords([source], preview, 'VN', 'machines')[0], source);
  assert.equal(applyPreviewRecords([source], setPreviewRecord(preview, 'KH', 'machines', source.id, null), 'KH', 'machines')[0], source);
});

test('screen text can be reset independently by page, language and country', () => {
  const shared = setPreviewText({}, 'VN', 'vi', '*', 'details', 'Toàn bộ');
  const edited = setPreviewText(shared, 'VN', 'vi', 'machine/SAAT', 'details', 'Máy');
  assert.equal(previewText(edited, 'VN', 'vi', 'machine/SAAT').details, 'Máy');
  assert.equal(previewText(edited, 'LA', 'vi', 'machine/SAAT').details, undefined);
  assert.equal(previewText(edited, 'VN', 'en', 'machine/SAAT').details, undefined);
  const reset = setPreviewText(edited, 'VN', 'vi', 'machine/SAAT', 'details', undefined);
  assert.equal(previewText(reset, 'VN', 'vi', 'machine/SAAT').details, undefined);
  assert.equal(previewText(reset, 'VN', 'vi', '*').details, 'Toàn bộ');
});

test('account and payment previews leave saved settings intact', () => {
  const developerPreviews = setPreviewRecord(setPreviewRecord({}, 'KH', 'account', 'account', {
    businessName: 'Preview business', 'preferences.noticeMachine': false,
  }), 'KH', 'machines', 'SW-TK001', { 'preview.gateway': 'asia-weiluy' });
  const raw = { ...defaultState, developerPreviews };
  const updated = applyPreviewAccount(raw);
  assert.equal(updated.businessName, 'Preview business');
  assert.equal(updated.preferences.noticeMachine, false);
  assert.equal(updated.paymentGatewaySettings.overrides['SW-TK001'], 'asia-weiluy');
  assert.equal(raw.paymentGatewaySettings.overrides['SW-TK001'], undefined);
  assert.equal(applyPreviewAccount(switchMarket(raw, 'VN')).businessName, defaultState.businessName);
});

test('forced telemetry updates operating states and an offline connection takes precedence', () => {
  const machines = createDemo('2026-12-11', 'normal', 'KH').machines;
  const ice = machinePreviewFields({ ...machines.find(item => item.kind === 'ice')!, status: 'online' });
  const empty = applyPreviewRecord(ice, { 'preview.tank': 'empty', 'preview.temperature': 5 });
  assert.deepEqual(demoTankTelemetry(empty, 21), { tank: 'empty', temperature: 5 });
  assert.equal(vendingStatus(empty, { locationName: '', operationEnabled: true }, 'empty'), 'tankEmpty');
  assert.deepEqual(demoTankTelemetry({ ...empty, status: 'offline' }, 21), { tank: 'unknown' });
  const ev = machinePreviewFields({ ...machines.find(item => item.kind === 'ev')!, status: 'online' });
  const charging = applyPreviewRecord(ev, { 'preview.chargerState': 'evCharging', 'preview.power': 8, 'preview.sessionSeconds': 300 });
  assert.equal(demoEvTelemetry(charging, 117).session?.power, 8);
  assert.equal(demoEvTelemetry(charging, 117).session?.seconds, 300);
  assert.deepEqual(demoEvTelemetry({ ...charging, status: 'offline' }, 117), { status: 'offline' });
});

test('meter and revenue edits update their views without altering the stored demo data', () => {
  const machine = createDemo('2026-12-11', 'normal', 'KH').machines[0];
  const day = '2026-12-11';
  const userId = 'demo-dara';
  const withMeter = setPreviewRecord({}, 'KH', 'meterReadings', machine.id + '/' + day, { electricity: 125.25 });
  const developerPreviews = setPreviewRecord(withMeter, 'KH', 'revenueRecipients', machine.id + '/' + userId, { percent: 12.5 });
  const state = {
    ...defaultState, developerPreviews,
    meterReadingsByMarket: { KH: { [machine.id]: [{ day, electricity: 120000 }] } },
    revenueRecipientsByMachine: { [machine.id]: [{ userId, basisPoints: 500 }] },
  };
  assert.equal(machineMeterReadings(state, machine.id)[0].electricity, 125250);
  assert.equal(machineRevenueRecipients(state, machine)[0].basisPoints, 1250);
  assert.equal(state.meterReadingsByMarket.KH[machine.id][0].electricity, 120000);
  assert.equal(state.revenueRecipientsByMachine[machine.id][0].basisPoints, 500);
  assert.deepEqual(machineRevenueRecipients(switchMarket(state, 'VN'), machine), []);
});
