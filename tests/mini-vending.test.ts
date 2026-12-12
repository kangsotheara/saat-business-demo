import assert from 'node:assert/strict';
import test from 'node:test';
import { changeCashlessMachineCurrency, emptyVendingActivity, restoreVendingActivity } from '../src/coffee-noodle.ts';
import { createDemo } from '../src/data.ts';
import { vendingChannelNumbers, saveChannelProduct, setChannelStock } from '../src/channel-vending.ts';
import { cambodiaMachineCurrency, supportsDualVendingCurrency } from '../src/markets.ts';

const data = createDemo('2026-12-12');
const cash = data.machines.find(machine => machine.id === 'MV-TK016')!;
const cashless = data.machines.find(machine => machine.id === 'MV-AE015')!;
const product = { id: 'product', name: '  Iced tea  ', price: 200, discountPrice: 150, image: 'data:image/jpeg;base64,abc' };

test('platform Mini Vending profiles control channel count independently from the bill acceptor', () => {
  assert.deepEqual(vendingChannelNumbers(cash), [1, 2, 3, 4]);
  assert.deepEqual(vendingChannelNumbers(cashless), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(vendingChannelNumbers({ ...cash, mini: undefined }), []);
  assert.equal(supportsDualVendingCurrency({ ...cash, mini: { channelCount: 4, billAcceptor: false } }, 'KH'), true);
  assert.equal(supportsDualVendingCurrency({ ...cashless, mini: { channelCount: 8, billAcceptor: true } }, 'KH'), false);
  const empty = {};
  assert.equal(saveChannelProduct(cash, empty, 5, product), empty);
  assert.equal(saveChannelProduct(cashless, empty, 9, product), empty);
  assert.equal(changeCashlessMachineCurrency(emptyVendingActivity, cash, 'KH', 'USD'), emptyVendingActivity);
  assert.equal(cambodiaMachineCurrency(cash, 'USD'), 'KHR');
  assert.ok(data.transactions.filter(row => row.machineId === cash.id).some(row => row.payment === 'cash' && row.currency === 'KHR'));
  assert.ok(data.transactions.filter(row => row.machineId === cashless.id).every(row => row.payment === 'digital'));
});

test('each Mini Vending channel manages its own product, photo, price, and multiple stock units', () => {
  const empty = {};
  assert.equal(setChannelStock(cashless, empty, 1, 3), empty);
  assert.equal(saveChannelProduct(cashless, empty, 1, { ...product, discountPrice: 201 }), empty);
  const configured = saveChannelProduct(cashless, empty, 1, product);
  assert.deepEqual(configured[1], { stock: 0, product: { ...product, name: 'Iced tea' } });
  const filled = setChannelStock(cashless, configured, 1, 12);
  assert.equal(filled[1]?.stock, 12);
  assert.equal(filled[2], undefined);
  assert.equal(setChannelStock(cashless, filled, 1, -1), filled);
  assert.equal(setChannelStock(cashless, filled, 1, 1.5), filled);
  assert.equal(saveChannelProduct(cashless, filled, 1, null), filled);
  const edited = saveChannelProduct(cashless, filled, 1, { ...product, price: 250 });
  assert.equal(edited[1]?.stock, 12);
  assert.equal(edited[1]?.product?.price, 250);
  const removed = saveChannelProduct(cashless, setChannelStock(cashless, edited, 1, 0), 1, null);
  assert.equal(removed[1], undefined);
});

test('cashless currency changes clear Mini Vending prices and retain products and stock after reload', () => {
  const channels = setChannelStock(cashless, saveChannelProduct(cashless, {}, 8, product), 8, 7);
  const prior = { ...emptyVendingActivity, channelInventory: { [cashless.id]: channels } };
  const changed = changeCashlessMachineCurrency(prior, cashless, 'KH', 'KHR');
  const restored = restoreVendingActivity(changed, 'KH');
  assert.equal(restored.machineCurrencies?.[cashless.id], 'KHR');
  assert.deepEqual(restored.channelInventory?.[cashless.id]?.[8], {
    stock: 7, product: { id: product.id, name: 'Iced tea', image: product.image, price: null },
  });
  assert.equal(prior.channelInventory?.[cashless.id]?.[8]?.product?.discountPrice, 150);
  assert.equal(changeCashlessMachineCurrency(changed, cashless, 'KH', 'KHR'), changed);
});
