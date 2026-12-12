import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo, formatMoney, marketLocations } from '../src/data.ts';
import { locale, tr } from '../src/i18n.ts';
import { currencyForMarket, languageForMarket, languagesForMarket, marketRoute, markets } from '../src/markets.ts';
import { defaultState, switchMarket } from '../src/service.ts';

test('country previews seed sales, machines and locations for their allowed currencies', () => {
  for (const market of ['KH','VN','LA'] as const) {
    const fixtures = createDemo('2026-12-11', 'normal', market);
    assert.deepEqual(new Set(fixtures.machines.filter(machine => machine.kind !== 'noodle').map(machine => machine.currency)), new Set(markets[market].currencies));
    assert.equal(fixtures.machines.find(machine => machine.kind === 'noodle')?.currency, 'KHR');
    assert.deepEqual(new Set(fixtures.transactions.map(row => row.currency)), new Set(markets[market].currencies));
    assert.ok(fixtures.machines.every(machine => marketLocations(market).some(location => location.id === machine.location)));
  }
  assert.equal(currencyForMarket('KH', 'USD'), 'USD');
  assert.equal(currencyForMarket('VN', 'USD'), 'VND');
  assert.equal(currencyForMarket('LA', 'KHR'), 'LAK');
  assert.match(formatMoney(1000, 'VND'), /₫$/);
  assert.match(formatMoney(1000, 'LAK'), /₭$/);
});

test('water sales use riel, dong or kip at each market’s default water price', () => {
  for (const market of ['KH', 'VN', 'LA'] as const) {
    const { machines, transactions } = createDemo('2026-12-11', 'normal', market);
    const { currency, defaultPrice } = markets[market];
    const water = machines.filter(machine => machine.kind === 'water');
    const waterIds = new Set(water.map(machine => machine.id));
    const sales = transactions.filter(row => waterIds.has(row.machineId));
    assert.ok(water.length && sales.length);
    assert.ok(water.every(machine => machine.currency === currency));
    assert.ok(sales.every(row => row.currency === currency && row.gross === row.quantity * defaultPrice));
  }
});

test('switching countries restores each country’s saved language, cart and machine assignments', () => {
  const cambodia = { ...defaultState, currency: 'USD', cart: { filter: 1 }, machineLocations: { 'SW-TK001': null } } as const;
  const vietnam = switchMarket(cambodia, 'VN');
  assert.equal(vietnam.lang, 'vi');
  assert.equal(vietnam.currency, 'VND');
  assert.deepEqual(vietnam.cart, {});
  assert.deepEqual(vietnam.machineLocations, {});

  const laos = switchMarket({ ...vietnam, lang: 'en', cart: { bags: 2 } }, 'LA');
  assert.equal(laos.lang, 'lo');
  assert.equal(laos.currency, 'LAK');
  assert.deepEqual(laos.cart, {});
  const restored = switchMarket(laos, 'KH');
  assert.equal(restored.currency, 'USD');
  assert.deepEqual(restored.cart, { filter: 1 });
  assert.equal(restored.machineLocations['SW-TK001'], null);
  assert.equal(switchMarket(restored, 'VN').lang, 'en');
  assert.deepEqual(switchMarket(restored, 'VN').cart, { bags: 2 });
});

test('Vietnamese and Lao have independent language and date locale support', () => {
  assert.equal(tr('vi','dashboard'), 'Trang chủ');
  assert.equal(tr('lo','dashboard'), 'ໜ້າຫຼັກ');
  assert.equal(locale('vi'), 'vi-VN');
  assert.equal(locale('lo'), 'lo-LA');
});

test('each country allows only its local language and English', () => {
  assert.deepEqual(languagesForMarket('KH'), ['km', 'en']);
  assert.deepEqual(languagesForMarket('VN'), ['vi', 'en']);
  assert.deepEqual(languagesForMarket('LA'), ['lo', 'en']);
  assert.equal(languageForMarket('KH', 'vi'), 'km');
  assert.equal(languageForMarket('VN', 'lo'), 'vi');
  assert.equal(languageForMarket('LA', 'km'), 'lo');
  assert.equal(languageForMarket('LA', 'en'), 'en');
});

test('Vietnam wallet-related links open reports and transaction reporting remains accessible', () => {
  for (const path of ['wallet', 'withdraw', 'settlement/2026-12-11', 'banks', 'khqr', 'share']) {
    assert.equal(marketRoute(path, 'VN'), 'analytics');
    assert.equal(marketRoute(path, 'KH'), path);
    assert.equal(marketRoute(path, 'LA'), path);
  }
  for (const path of ['analytics', 'ledger/today', 'ledger/machine/SW-TK001', 'tax-reporting', 'transaction/TX-1']) {
    assert.equal(marketRoute(path, 'VN'), path);
  }
});

test('tax reporting is available only for the Vietnam market', () => {
  assert.equal(marketRoute('tax-reporting', 'VN'), 'tax-reporting');
  assert.equal(marketRoute('tax-reporting', 'KH'), 'analytics');
  assert.equal(marketRoute('tax-reporting', 'LA'), 'analytics');
});

test('switching back to a country replaces a previously saved unsupported language', () => {
  const laos = { ...switchMarket(defaultState, 'LA'), lang: 'vi' } as const;
  const cambodia = switchMarket(laos, 'KH');
  assert.equal(switchMarket(cambodia, 'LA').lang, 'lo');
});
