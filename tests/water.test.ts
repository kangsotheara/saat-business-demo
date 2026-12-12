import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo } from '../src/data.ts';
import { isWaterMachine, marketWaterSettings, migrateCambodiaWaterSettings, parseFixedValue,
  saveWaterControls, waterStatus } from '../src/water.ts';
import { markets } from '../src/markets.ts';

const demo = createDemo('2026-12-11');
function waterMachine(id: string) {
  const machine = demo.machines.find(item => item.id === id);
  assert.ok(machine && isWaterMachine(machine));
  return machine;
}

test('shows availability only for an online machine with operation enabled', () => {
  const machine = waterMachine('SW-TK001');
  const settings = machine.water.defaults;
  assert.equal(waterStatus(machine, settings, 'fullEnough'), 'waterAvailable');
  assert.equal(waterStatus(machine, settings, 'empty'), 'waterEmpty');
  assert.equal(waterStatus(machine, settings, 'unknown'), 'tankUnknown');
  assert.equal(waterStatus(machine, { ...settings, operationEnabled: false }, 'empty'), 'operationOff');
  assert.equal(waterStatus({ ...machine, status: 'offline' }, settings, 'fullEnough'), 'offline');
  assert.equal(machine.water.filters.length, 5);
  assert.ok(machine.water.filters.every(stage => stage.replaced < stage.due));
});

test('enforces owner, recipient and offline permissions when saving machine controls', () => {
  const machine = waterMachine('SW-TK001');
  const locked = waterMachine('SW-BK012');
  const settings = machine.water.defaults;
  const changes = { pricePerLitre: 25, operationEnabled: false, locationName: 'Front door' };
  assert.deepEqual(saveWaterControls(machine, settings, changes), { ...settings, ...changes });
  assert.equal(saveWaterControls(machine, settings, changes, 'demo-dara'), null);
  assert.equal(saveWaterControls(locked, locked.water.defaults, changes), null);
  assert.deepEqual(saveWaterControls({ ...machine, status: 'offline' }, settings, changes),
    { ...settings, locationName: changes.locationName });
});

test('parses currency and percentage precision', () => {
  assert.equal(parseFixedValue('0.21', 2), 21);
  assert.equal(parseFixedValue('600', 0), 600);
  assert.equal(parseFixedValue('600.50', 0), null);
  assert.equal(parseFixedValue('2.001', 2), null);
});

test('uses local price currencies and restricts revenue splits to Cambodia', () => {
  const machine = waterMachine('SW-TK001');
  const settings = marketWaterSettings(machine, 'KH');
  assert.equal(markets.KH.currency, 'KHR');
  assert.equal(markets.VN.currency, 'VND');
  assert.equal(markets.LA.currency, 'LAK');
  assert.equal(settings.pricePerLitre, 600);
  assert.equal(settings.recipients.length, 1);
  for (const market of ['VN', 'LA'] as const) {
    assert.equal(marketWaterSettings(machine, market).pricePerLitre, markets[market].defaultPrice);
    assert.deepEqual(marketWaterSettings(machine, market, settings).recipients, []);
  }
});

test('retains saved KHR prices and preserves other settings when migrating USD prices', () => {
  const khr = waterMachine('SW-CM007');
  const legacy = { ...khr.water.defaults, pricePerLitre: 23, operationEnabled: false, locationName: 'Entrance' };
  for (const id of ['SW-TK001', 'SW-BK012']) {
    const machine = waterMachine(id);
    assert.equal(machine.currency, 'KHR');
    assert.deepEqual(migrateCambodiaWaterSettings(machine, legacy), { ...legacy, pricePerLitre: 600 });
  }
  assert.equal(migrateCambodiaWaterSettings(khr, { ...legacy, pricePerLitre: 750 }).pricePerLitre, 750);
});
