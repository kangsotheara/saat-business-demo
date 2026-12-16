import assert from 'node:assert/strict';
import test from 'node:test';
import { reportChartScale } from '../src/chart-scale.ts';

test('sales chart uses short labels below a million and through billions of dong', () => {
  for (const [peak, expected] of [
    [800, ['800','400','0']], [850_000, ['860K','430K','0']],
    [999_999, ['1M','500K','0']], [1_000_000, ['1M','500K','0']],
    [3_120_800, ['3.2M','1.6M','0']], [10_000_000, ['10M','5M','0']],
    [100_000_000, ['100M','50M','0']], [120_000_000, ['120M','60M','0']],
    [1_200_000_000, ['1.2B','600M','0']],
  ] as const) {
    const scale = reportChartScale(peak, 'VND', 'en-GB');
    assert.deepEqual(scale.ticks.map(tick => tick.label), expected);
    assert.ok(scale.max >= peak);
    assert.equal(scale.ticks[1].value * 2, scale.max);
  }
  assert.equal(reportChartScale(3_120_800, 'VND', 'vi-VN').ticks[0].label, '3,2M');
});

test('the report axis keeps cent precision and a nonzero scale for empty data', () => {
  const labels = (cents: number) => reportChartScale(cents, 'USD', 'en-GB').ticks.map(t => t.label);
  assert.deepEqual(labels(1), ['0.02','0.01','0']);
  assert.deepEqual(labels(100_000), ['1K','500','0']);
  for (const currency of ['KHR','VND','LAK','USD'] as const) {
    for (const peak of [0, 1, 99, 999, 1000, 999_900, 100_100_000, 999_999_999_999]) {
      const scale = reportChartScale(peak, currency, 'en-GB');
      assert.ok(scale.max >= peak && scale.max > 0);
      assert.equal(new Set(scale.ticks.map(t => t.label)).size, 3);
      assert.ok(scale.ticks.every(t => t.label.length <= 5));
    }
  }
});
