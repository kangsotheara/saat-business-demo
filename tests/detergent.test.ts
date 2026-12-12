import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyVendingActivity, restoreVendingActivity } from '../src/coffee-noodle.ts';
import { createDemo } from '../src/data.ts';
import {
  defaultDetergentSettings, detergentChannels, detergentChannelSales, detergentTank, platformDetergentPrice, saveDetergentProduct,
} from '../src/detergent.ts';
import type { Transaction } from '../src/models.ts';

const today = '2026-12-12';
const data = createDemo(today);
const machine = data.machines.find(item => item.kind === 'detergent')!;

test('platform products are read-only and custom channels are retained independently', () => {
  const product = { name: '  House detergent  ', price: 4200, image: 'data:image/jpeg;base64,abc' };
  assert.equal(saveDetergentProduct(defaultDetergentSettings, '1', product), defaultDetergentSettings);
  const custom = saveDetergentProduct({ mode: 'custom', custom: {} }, '1', product);
  assert.deepEqual(custom.custom['1'], { ...product, name: 'House detergent' });
  assert.equal(custom.custom['2'], undefined);
  assert.equal(saveDetergentProduct(custom, '3', { ...product, price: 0 }), custom);
  const backToPlatform = { ...custom, mode: 'platform' } as const;
  const restored = restoreVendingActivity({ ...emptyVendingActivity, detergent: { [machine.id]: backToPlatform } }, 'KH');
  assert.deepEqual(restored.detergent?.[machine.id], backToPlatform);
  assert.equal(platformDetergentPrice('1', 'KHR'), 3600);
});

test('tank readings are independent and an offline machine has no current sensor readings', () => {
  assert.deepEqual(detergentChannels.map(channel => detergentTank(machine, channel)), ['available', 'empty', 'available']);
  assert.equal(detergentTank({ ...machine, preview: { detergentTanks: { '3': 'empty' } } }, '3'), 'empty');
  assert.equal(detergentTank({ ...machine, status: 'offline' }, '1'), 'unknown');
  assert.equal(detergentTank({ ...machine, detergentTanks: undefined }, '2'), 'unknown');
});

test('channel reports preserve historical product names and exclude other currencies and dates', () => {
  const fixture = detergentChannelSales(data.transactions, machine, [today, today]);
  assert.ok(fixture.channels.every(item => item.litres > 0));
  const sale: Transaction = {
    id: '001', machineId: machine.id, day: today, time: '12:00', gross: 4200, owner: 4200, currency: machine.currency,
    quantity: 1, payment: 'cash', detergentChannel: '1', itemName: 'House detergent',
  };
  const rows: Transaction[] = [
    sale,
    { ...sale, id: '002', itemName: 'Previous name', quantity: 2, gross: 6800 },
    { ...sale, id: '003', detergentChannel: undefined },
    { ...sale, id: '004', currency: 'USD' },
    { ...sale, id: '005', day: '2026-12-11' },
  ];
  const report = detergentChannelSales(rows, machine, [today, today]);
  assert.equal(report.channels[0].litres, 3);
  assert.equal(report.channels[0].gross, 11000);
  assert.deepEqual([...report.channels[0].products.keys()], ['House detergent', 'Previous name']);
  assert.equal(report.channels[1].gross, 0);
  assert.deepEqual(report.unassigned, { litres: 1, gross: 4200 });
});
