import assert from 'node:assert/strict';
import test from 'node:test';
import { changeCashlessMachineCurrency, emptyVendingActivity, restoreVendingActivity } from '../src/coffee-noodle.ts';
import { createDemo } from '../src/data.ts';
import { machineTransactions } from '../src/machine-sales.ts';
import { cambodiaMachineCurrency, hasCambodiaBillAcceptor, supportsDualVendingCurrency } from '../src/markets.ts';

const today = '2026-12-12';
const data = createDemo(today);

test('Cambodia bill-acceptor machines and their demo sales use KHR', () => {
  for (const kind of ['coffee', 'snack', 'ice', 'wash'] as const) {
    assert.equal(hasCambodiaBillAcceptor({ kind }), true);
    assert.equal(cambodiaMachineCurrency({ kind }, 'USD'), 'KHR');
    const machines = data.machines.filter(machine => machine.kind === kind);
    assert.ok(machines.length > 0);
    for (const machine of machines) {
      assert.equal(machine.currency, 'KHR');
      assert.ok(data.transactions.filter(row => row.machineId === machine.id).every(row => row.currency === 'KHR'));
      assert.equal(changeCashlessMachineCurrency(emptyVendingActivity, machine, 'KH', 'USD'), emptyVendingActivity);
    }
  }
});

test('only assigned condom, mini, and locker vending support changing Cambodian currency', () => {
  assert.deepEqual(data.machines.filter(machine => supportsDualVendingCurrency(machine, 'KH')).map(machine => machine.kind).sort(), ['condom', 'mini', 'noodle']);
  const mini = data.machines.find(machine => machine.id === 'MV-AE015')!;
  const condom = data.machines.find(machine => machine.kind === 'condom')!;
  const allCashlessSales = data.transactions.filter(row => [mini.id, condom.id].includes(row.machineId));
  assert.ok(allCashlessSales.length > 0);
  assert.ok(allCashlessSales.every(row => row.payment === 'digital'));
  const settings = changeCashlessMachineCurrency(emptyVendingActivity, mini, 'KH', 'KHR');
  assert.equal(settings.machineCurrencies?.[mini.id], 'KHR');
  assert.equal(restoreVendingActivity(settings, 'KH').machineCurrencies?.[mini.id], 'KHR');
  assert.equal(cambodiaMachineCurrency(mini, 'USD'), 'USD');
  const khrMini = { ...mini, currency: 'KHR' } as const;
  assert.equal(machineTransactions(data.transactions, khrMini, today).length, 0);
  assert.ok(machineTransactions(data.transactions, mini, today).length > 0);
  assert.equal(changeCashlessMachineCurrency(settings, condom, 'VN', 'USD'), settings);
});
