import assert from 'node:assert/strict';
import test from 'node:test';
import { isMeterDay, parseMeterValue, recentMeterUsage, saveMeterReading } from '../src/meter-readings.ts';

test('meter input accepts nonnegative cumulative readings and actual dates through today', () => {
  assert.equal(parseMeterValue('0'), 0);
  assert.equal(parseMeterValue(' 45,125 '), 45125);
  for (const text of ['', '-2', '12.0001', '1e3', '1,234.5']) assert.equal(parseMeterValue(text), undefined);
  assert.ok(isMeterDay('2024-02-29', '2026-12-11'));
  assert.equal(isMeterDay('2026-02-29', '2026-12-11'), false);
  assert.equal(isMeterDay('2026-12-12', '2026-12-11'), false);
});

test('partial edits on the same day preserve the other meter and keep each machine and market separate', () => {
  let log = saveMeterReading({}, 'KH', 'SI-CM002', { day: '2026-12-11', electricity: 0 });
  log = saveMeterReading(log, 'KH', 'SI-CM002', { day: '2026-12-11', water: { amount: 3500, unit: 'm³' } });
  log = saveMeterReading(log, 'KH', 'SI-CM002', { day: '2026-12-08', electricity: 4000 });
  log = saveMeterReading(log, 'VN', 'SI-CM002', { day: '2026-12-10', electricity: 9000 });
  log = saveMeterReading(log, 'KH', 'SW-TK001', { day: '2026-12-10', electricity: 1000 });
  const readings = log.KH!['SI-CM002'];
  assert.deepEqual(readings.map(item => item.day), ['2026-12-11', '2026-12-08']);
  assert.equal(readings[0].electricity, 0);
  assert.equal(readings[0].water?.amount, 3500);
  assert.equal(log.VN!['SI-CM002'][0].electricity, 9000);
  assert.equal(log.KH!['SW-TK001'][0].electricity, 1000);
});

test('usage compares consecutive readings for each meter and converts water units exactly', () => {
  const usage = recentMeterUsage([
    { day: '2026-12-11', water: { amount: 4025, unit: 'm³' } },
    { day: '2026-12-10', electricity: 300 },
    { day: '2026-12-08', water: { amount: 4000000, unit: 'L' }, electricity: 500 },
  ]);
  assert.equal(usage.waterDelta, 25000);
  assert.equal(usage.electricityDelta, -200);
  assert.equal(usage.previousWater?.day, '2026-12-08');
  assert.equal(recentMeterUsage([]).waterDelta, undefined);
});
