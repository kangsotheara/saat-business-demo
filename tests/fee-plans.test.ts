import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemo } from '../src/data.ts';
import { trialState } from '../src/service.ts';
import { balanceOf, prepaidFor, post } from '../src/prepaid.ts';
import { activePlans, renewal, saleFees, saleCharge } from '../src/fee-plans.ts';

const today = '2026-12-14';
for (const market of ['KH', 'VN', 'LA'] as const) {
  const state = trialState('?trial=1&market=' + market)!;
  const book = prepaidFor(state);
  const { machines, transactions } = createDemo(today, 'normal', market);
  const funded = post(post(state, book, { type: 'start', amount: 500000, id: 'TEST', at: 1 }), book, {
    type: 'confirm',
    id: 'TEST',
    at: 2,
  });
  test(market + ' plans follow owned equipment and advance once per billing period', () => {
    const plans = activePlans(state, machines, today);
    assert.deepEqual(
      plans.map((p) => [p.cycle, p.due]),
      [
        ['monthly', '2026-12-20'],
        ['yearly', '2027-01-15'],
      ],
    );
    assert.match(plans[1].scope, /SW-TK001/);
    assert.deepEqual(activePlans(state, [], today), []);
    assert.deepEqual(activePlans({ ...state, scenario: 'empty' }, machines, today), []);
    assert.deepEqual(
      activePlans(
        state,
        machines.map((m) => ({ ...m, delegatedRole: 'manager' as const })),
        today,
      ),
      [],
    );
    let paid = funded;
    for (const plan of plans) {
      const action = renewal(plan, 3)!;
      assert.equal(post(state, book, action), state);
      paid = post(paid, book, action);
      assert.equal(post(paid, book, action), paid);
      assert.deepEqual(prepaidFor(paid).entries[0].source, {
        type: 'plan',
        key: plan.key,
        scope: plan.scope,
        due: plan.due,
        cycle: plan.cycle,
      });
    }
    assert.equal(balanceOf(prepaidFor(paid)), 500000 - plans[0].amount - plans[1].amount);
    const renewed = activePlans(paid, machines, today);
    assert.deepEqual(
      renewed.map((p) => p.due),
      ['2027-01-20', '2028-01-15'],
    );
    assert.ok(renewed.every((p) => !renewal(p, 4)));
    assert.equal(activePlans(paid, machines, '2026-12-21')[0].advanced, false);
  });
  test(market + ' per-sale estimates and debits trace one unique owned cash or digital sale', () => {
    const machine = machines.find((m) => m.id === 'SW-TK001')!;
    const cash = {
      ...transactions[0],
      id: 'A',
      machineId: machine.id,
      day: today,
      gross: 1000,
      payment: 'cash' as const,
    };
    const digital = { ...cash, id: 'B', payment: 'digital' as const };
    const sales = [
      cash,
      cash,
      digital,
      { ...cash, id: 'C', day: '2026-12-13' },
      { ...digital, id: 'D', machineId: 'other' },
      { ...cash, id: 'E', gross: 0 },
    ];
    const devices = [machine, { ...machine, id: 'other', delegatedRole: 'manager' as const }];
    const fees = saleFees(book, devices, sales, today);
    assert.deepEqual(
      fees.map((f) => [f.count, f.estimate]),
      market === 'KH'
        ? [
            [1, 20],
            [1, 30],
          ]
        : [
            [1, 100],
            [1, 150],
          ],
    );
    let paid = funded;
    for (const fee of fees) {
      const action = saleCharge(market, fee.sample!, 3);
      assert.equal(action.amount, fee.amount);
      assert.equal(post(state, book, action), state);
      paid = post(paid, book, action);
      assert.equal(post(paid, book, action), paid);
      assert.deepEqual(prepaidFor(paid).entries[0].source, {
        type: 'sale',
        machine: machine.id,
        method: fee.method,
        receipt: fee.sample!.id,
      });
    }
    assert.equal(balanceOf(prepaidFor(paid)), 500000 - fees[0].estimate - fees[1].estimate);
    assert.ok(saleFees(prepaidFor(paid), devices, sales, today).every((f) => !f.sample && f.count === 1));
  });
}
