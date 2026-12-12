import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activeLockerCurrency, availableCoffee, changeLockerCurrency, coffeeMenu, cupsRemaining, editLocker, emptyVendingActivity,
  linkCoffee, lockerSettings, menuSales, restoreVendingActivity, saveCoffeeMenu, saveLockerSlot,
  saveNoodleItem, setCups, setLockerDoor,
} from '../src/coffee-noodle.ts';
import { createDemo } from '../src/data.ts';
import type { Machine, Transaction } from '../src/models.ts';

const today = '2026-12-12';
const data = createDemo(today);
const coffee = data.machines.find(item => item.id === 'CF-TK010')!;
const otherCoffee = data.machines.find(item => item.id === 'CF-BK005')!;
const locker = data.machines.find(item => item.kind === 'noodle')!;
const machine: Machine = { ...locker, id: 'NL-PLATFORM014', name: 'Cabinet', lockerCount: 12 };
const product = { id: 'spicy', name: 'Spicy chicken', price: 5000, discountPrice: 4500, image: 'data:image/jpeg;base64,ABC' };

test('coffee has eight default menu items, per-machine menu overrides and a physical cup count', () => {
  const menu = coffeeMenu.map(item => ({ id: item.id, name: item.name[0] }));
  const sales = menuSales(data.transactions, coffee, menu, [today, today]);
  assert.equal(sales.length, 8);
  assert.ok(sales[0].quantity >= sales[7].quantity);
  const counted = setCups(emptyVendingActivity, coffee, 12);
  assert.equal(cupsRemaining(counted, coffee), 12);
  assert.equal(setCups(counted, coffee, -1), counted);
  const configured = saveCoffeeMenu(counted, coffee, 'K6', { name: 'House latte', price: 250, image: product.image });
  assert.equal(configured.coffeeMenus?.[coffee.id]?.K6?.name, 'House latte');
  assert.equal(configured.coffeeMenus?.[coffee.id]?.K6?.price, 250);
  assert.equal(configured.coffeeMenus?.[otherCoffee.id], undefined);
  assert.equal(saveCoffeeMenu(configured, coffee, 'K9', { price: 250 }), configured);
  const reset = saveCoffeeMenu(configured, coffee, 'K6', { name: 'House latte' });
  assert.equal(reset.coffeeMenus?.[coffee.id]?.K6?.price, undefined);
  assert.deepEqual(menuSales(data.transactions, coffee, menu, [today, today]), sales);
});

test('platform-assigned cabinets provide their capacity and can link to an available coffee machine', () => {
  const second = { ...machine, id: 'NL-PLATFORM015' };
  const assigned = [...data.machines, machine, second];
  const standalone = emptyVendingActivity;
  assert.equal(lockerSettings(standalone, machine).slots.length, 12);
  assert.deepEqual(lockerSettings(standalone, machine).menu, []);
  assert.equal(lockerSettings(standalone, machine).coffeeId, undefined);
  assert.equal(linkCoffee(standalone, machine, coffee.id, assigned), standalone);
  const linked = linkCoffee(standalone, machine, otherCoffee.id, assigned);
  assert.equal(lockerSettings(linked, machine).coffeeId, otherCoffee.id);
  assert.ok(!availableCoffee(linked, second.id, assigned).some(item => item.id === otherCoffee.id));
  assert.equal(linkCoffee(linked, second, otherCoffee.id, assigned), linked);
  const released = linkCoffee(linked, machine, undefined, assigned);
  assert.equal(lockerSettings(linkCoffee(released, second, otherCoffee.id, assigned), second).coffeeId, otherCoffee.id);
});

test('opening a locker preserves product assignment and stock; offline doors cannot be actuated', () => {
  let activity = emptyVendingActivity;
  activity = editLocker(activity, machine, saved => saveNoodleItem(saved, product));
  activity = editLocker(activity, machine, saved => saveLockerSlot(saved, 1, { menuId: product.id, stocked: true }));
  const opened = setLockerDoor(activity, machine, 1, true);
  assert.deepEqual(lockerSettings(opened, machine).slots[1], { menuId: product.id, stocked: true, unlocked: true });
  assert.equal(setLockerDoor(opened, { ...machine, status: 'offline' }, 1, false), opened);
  assert.equal(setLockerDoor(opened, machine, 99, false), opened);
});

test('currency switching clears both prices while keeping images, cabinet slots and historical currency', () => {
  let prior = emptyVendingActivity;
  prior = editLocker(prior, machine, saved => saveNoodleItem(saved, product));
  prior = editLocker(prior, machine, saved => saveLockerSlot(saved, 0, { menuId: product.id, stocked: true }));
  const updated = changeLockerCurrency(prior, machine, 'USD');
  assert.equal(activeLockerCurrency(updated, machine), 'USD');
  const settings = lockerSettings(updated, machine);
  assert.deepEqual(settings.menu[0], { id: product.id, name: product.name, image: product.image, price: null });
  assert.deepEqual(settings.slots, lockerSettings(prior, machine).slots);
  assert.equal(saveNoodleItem(settings, { ...product, price: 200, discountPrice: 210 }), settings);
  const usdMachine = { ...machine, currency: 'USD' } as const;
  const rows: Transaction[] = [
    { id: 'past', machineId: machine.id, day: today, time: '10:00', gross: 4500, owner: 4500, currency: 'KHR', quantity: 1, payment: 'cash', menuItemId: product.id },
    { id: 'new', machineId: machine.id, day: today, time: '11:00', gross: 125, owner: 125, currency: 'USD', quantity: 1, payment: 'cash', menuItemId: product.id },
  ];
  assert.equal(menuSales(rows, usdMachine, settings.menu, [today, today])[0].gross, 125);
  assert.equal(menuSales(rows, machine, settings.menu, [today, today])[0].gross, 4500);
});

test('old duplicate pairings are resolved without discarding cabinet menus', () => {
  const previous = {
    ...emptyVendingActivity, machines: [machine],
    lockers: { [machine.id]: { coffeeId: coffee.id, menu: [product], slots: [] } },
  };
  const restored = restoreVendingActivity(previous, 'KH');
  assert.equal(lockerSettings(restored, locker).coffeeId, coffee.id);
  assert.equal(lockerSettings(restored, machine).coffeeId, undefined);
  assert.deepEqual(lockerSettings(restored, machine).menu, [product]);
});

test('legacy Cambodian coffee prices are cleared once and new-currency prices survive a reload', () => {
  const legacy = { ...emptyVendingActivity, coffeeCurrencies: { [coffee.id]: 'USD' as const }, coffeeMenus: { [coffee.id]: { K6: { name: 'House latte', price: 250 } } } };
  const migrated = restoreVendingActivity(legacy, 'KH');
  assert.equal(migrated.coffeeMenus?.[coffee.id]?.K6?.name, 'House latte');
  assert.ok(coffeeMenu.every(item => migrated.coffeeMenus?.[coffee.id]?.[item.id]?.price === null));
  assert.equal(migrated.coffeeCurrencies?.[coffee.id], 'KHR');
  const saved = saveCoffeeMenu(migrated, coffee, 'K6', { name: 'House latte', price: 6500 });
  assert.equal(restoreVendingActivity(saved, 'KH').coffeeMenus?.[coffee.id]?.K6?.price, 6500);
});
