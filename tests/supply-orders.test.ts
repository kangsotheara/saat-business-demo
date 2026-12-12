import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo, supplies } from '../src/data.ts';
import { defaultState, switchMarket } from '../src/service.ts';
import type { DeliveryAddress, Order } from '../src/models.ts';
import {
  changeSupplyDelivery, googleMapsPin, normalizeDeliveryPhone, parseDeliveryPin, quoteSupplyDelivery,
  snapshotSupplyLine, supplyDepots, supplyOrderSubtotal, supplyPaymentProviders, supplyPrice,
} from '../src/supply-orders.ts';

const filter = supplies.find(supply => supply.id === 'filter')!;
const office: DeliveryAddress = {
  id: 'ADDR-1', name: 'Office', address: 'Office, Phnom Penh', pin: supplyDepots.KH,
};
const store: DeliveryAddress = {
  id: 'ADDR-2', name: 'Store', address: 'Store, Kandal', pin: { lat: 11.35, lng: 105 },
};

test('supply prices use the selected market price and persist the ordered item price', () => {
  assert.equal(supplyPrice(filter, 'KHR'), filter.prices?.KHR);
  assert.equal(supplyPrice(filter, 'USD'), filter.prices?.USD);
  const line = snapshotSupplyLine(filter, 2, 'KHR')!;
  const changedPrices = [{ ...filter, prices: { ...filter.prices, KHR: 42 } }];
  assert.equal(supplyOrderSubtotal([line], 'KHR', changedPrices), 2 * filter.prices!.KHR!);
  assert.equal(snapshotSupplyLine(filter, 0, 'KHR'), undefined);
  assert.equal(snapshotSupplyLine(filter, 100, 'KHR'), undefined);
});

test('delivery quotes depend on the pin, goods, quantity and checkout currency', () => {
  const line = snapshotSupplyLine(filter, 1, 'KHR')!;
  assert.equal(quoteSupplyDelivery([line], office.pin, 'KH', 'KHR'), 4000);
  assert.equal(quoteSupplyDelivery([line], store.pin, 'KH', 'KHR'), 11000);
  assert.equal(quoteSupplyDelivery([line], office.pin, 'KH', 'USD'), 100);
  assert.ok(quoteSupplyDelivery([{ ...line, quantity: 20 }], office.pin, 'KH', 'KHR')! > 4000);
  assert.ok(quoteSupplyDelivery([{ ...line, deliveryUnits: 20 }], office.pin, 'KH', 'KHR')! > 4000);
  assert.equal(quoteSupplyDelivery([], office.pin, 'KH', 'KHR'), undefined);
});

test('delivery edits re-quote unconfirmed orders and preserve confirmed orders', () => {
  const line = snapshotSupplyLine(filter, 2, 'KHR')!;
  const order: Order = {
    id: 'ORD-1', day: '2026-12-12', status: 'awaitingPayment', market: 'KH', currency: 'KHR',
    address: office.address, deliveryAddress: office, deliveryFee: 4000, lines: [line], phone: '012345678',
  };
  for (const status of ['awaitingPayment', 'pendingConfirmation'] as const) {
    const updated = changeSupplyDelivery({ ...order, status }, store, 'KH');
    assert.deepEqual(updated.deliveryAddress, store);
    assert.notEqual(updated.deliveryAddress?.pin, store.pin);
    assert.equal(updated.address, store.address);
    assert.equal(updated.deliveryFee, 11000);
    assert.equal(updated.lines, order.lines);
    assert.equal(updated.phone, order.phone);
  }
  const confirmed = { ...order, status: 'confirmed' } as const;
  assert.equal(changeSupplyDelivery(confirmed, store, 'KH'), confirmed);
});

test('exact location accepts coordinates, Google Maps pins and place links', () => {
  const exact = { lat: 11.567, lng: 104.899 };
  assert.deepEqual(parseDeliveryPin('11.567, 104.899'), exact);
  assert.deepEqual(parseDeliveryPin(googleMapsPin(exact)), exact);
  assert.deepEqual(parseDeliveryPin('https://www.google.com/maps/@11.567,104.899,16z'), exact);
  assert.deepEqual(parseDeliveryPin('https://www.google.com/maps/place/Office/@11,104,16z/data=!3d11.567!4d104.899'), exact);
  assert.equal(parseDeliveryPin('1011.567,104.899'), undefined);
  assert.equal(parseDeliveryPin('https://www.google.com/maps?q=1011.567,104.899'), undefined);
  assert.equal(parseDeliveryPin('https://google.example.org/maps?q=11.567,104.899'), undefined);
  assert.equal(parseDeliveryPin('https://www.google.com/maps/%E0%A4%A'), undefined);
  assert.equal(normalizeDeliveryPhone('+855 (12) 345-678'), '+85512345678');
  assert.equal(normalizeDeliveryPhone('012345abc'), undefined);
});

test('market switching preserves address books, supply currencies and the profile phone', () => {
  const cambodia = { ...defaultState, deliveryAddresses: [office], ownerPhone: '012345678', supplyCurrency: 'USD' } as const;
  const vietnam = switchMarket(cambodia, 'VN');
  assert.deepEqual(vietnam.deliveryAddresses, []);
  assert.equal(vietnam.supplyCurrency, undefined);
  assert.equal(vietnam.ownerPhone, cambodia.ownerPhone);
  const restored = switchMarket({ ...vietnam, supplyCurrency: 'VND' }, 'KH');
  assert.deepEqual(restored.deliveryAddresses, [office]);
  assert.equal(restored.supplyCurrency, 'USD');
  assert.equal(switchMarket(restored, 'VN').supplyCurrency, 'VND');
});

test('each market has its own checkout QR and ordered timeline timestamps', () => {
  assert.deepEqual(Object.values(supplyPaymentProviders).map(provider => provider.title), ['KHQR', 'VietQR', 'Lao QR']);
  assert.equal(new Set(Object.values(supplyPaymentProviders).map(provider => provider.qr)).size, 3);
  for (const market of ['KH', 'VN', 'LA'] as const) {
    for (const order of createDemo('2026-12-12', 'normal', market).orders) {
      assert.equal(order.market, market);
      assert.equal(order.events?.at(-1)?.status, order.status);
      const timestamps = order.events!.map(event => Date.parse(event.at));
      assert.ok(timestamps.every((time, index) => Number.isFinite(time) && (index === 0 || time > timestamps[index - 1])));
    }
  }
});
