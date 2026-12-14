import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemo } from '../src/data.ts';
import { trialState } from '../src/service.ts';
import { balanceOf, prepaidFor, post } from '../src/prepaid.ts';
import { activePlans, renewal, saleFees, saleCharge, quoteSale } from '../src/fee-plans.ts';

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
      currency: market === 'KH' ? 'KHR' : market === 'LA' ? 'LAK' : 'VND',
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
            [1, 15],
          ]
        : [
            [1, 100],
            [1, 15],
          ],
    );
    let paid = funded;
    for (const fee of fees) {
      const action = saleCharge(market, fee.sample!, 3)!;
      assert.equal(action.amount, fee.estimate);
      assert.equal(post(state, book, action), state);
      paid = post(paid, book, action);
      assert.equal(post(paid, book, action), paid);
      assert.deepEqual(prepaidFor(paid).entries[0].source, {
        type: 'sale',
        machine: machine.id,
        method: fee.method,
        receipt: fee.sample!.id,
        calculation: { gross: 1000, localGross: 1000, originalCurrency: cash.currency, rate: fee.rate },
      });
    }
    assert.equal(balanceOf(prepaidFor(paid)), 500000 - fees[0].estimate - fees[1].estimate);
    assert.ok(saleFees(prepaidFor(paid), devices, sales, today).every((f) => !f.sample && f.count === 1));
  });
}

const demo = createDemo(today, 'normal', 'KH');
const sample = {
  ...demo.transactions[0],
  currency: 'KHR' as const,
  machineId: 'SW-TK001',
  day: today,
  gross: 150,
  owner: 20,
  payment: 'cash' as const,
};
const pct = { kind: 'percentage' as const, basisPoints: 100 };
const fixed = { kind: 'fixed' as const, amount: 35 };
const account = prepaidFor(trialState('?trial=1&market=KH')!);
test('Rules can be reversed. Percentage rounds per gross receipt and flat fees ignore sale size and quantity', () => {
  const rows = [
    sample,
    { ...sample, id: '2' },
    { ...sample, id: '3', gross: 50000, quantity: 10, payment: 'digital' as const },
  ];
  const fees = saleFees(account, demo.machines, rows, today, { cash: pct, digital: fixed });
  assert.deepEqual(
    fees.map((f) => f.estimate),
    [4, 35],
  );
  assert.equal(saleCharge('KH', sample, 10, pct)?.amount, 2);
  assert.equal(saleCharge('KH', rows[2], 10, fixed)?.amount, 35);
});
test('Percentage on a Cambodian USD receipt converts cents to KHR before rounding', () => {
  const usd = { ...sample, currency: 'USD' as const, gross: 125 };
  const charge = saleCharge('KH', usd, 2, { kind: 'percentage', basisPoints: 125 })!;
  assert.equal(charge.amount, 63);
  assert.equal(charge.source.calculation?.localGross, 5000);
  assert.equal(charge.source.calculation?.khrPerDollar, 4000);
  assert.equal(saleCharge('KH', usd, 2, fixed)?.amount, 35);
  assert.equal(saleCharge('LA', usd, 2, pct), undefined);
});
test('Tiny sales never create zero debits. Invalid gross or rates never issue charges', () => {
  const tiny = { ...sample, gross: 1 };
  assert.equal(quoteSale('KH', tiny, pct)?.amount, 0);
  assert.equal(saleCharge('KH', tiny, 2, pct), undefined);
  assert.equal(
    saleFees(account, demo.machines, [tiny], today, { cash: pct, digital: fixed })[0].sample,
    undefined,
  );
  for (const n of [0, -5, 1.2, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(quoteSale('KH', { ...sample, gross: n }, pct), undefined);
    assert.equal(quoteSale('KH', sample, { kind: 'fixed', amount: n }), undefined);
    assert.equal(quoteSale('KH', sample, { kind: 'percentage', basisPoints: n }), undefined);
  }
});
test('A posted rate is preserved and changing rates cannot charge an existing receipt again', () => {
  const state = trialState('?trial=1&market=KH')!;
  const who = prepaidFor(state);
  const funded = post(post(state, who, { type: 'start', id: 'T', at: 1, amount: 100 }), who, {
    type: 'confirm',
    id: 'T',
    at: 2,
  });
  const rate = { ...pct };
  const paid = post(funded, who, saleCharge('KH', sample, 3, rate)!);
  rate.basisPoints = 200;
  assert.deepEqual(prepaidFor(paid).entries[0].source, saleCharge('KH', sample, 4, pct)?.source);
  assert.equal(post(paid, who, saleCharge('KH', sample, 5, fixed)!), paid);
  assert.equal(balanceOf(prepaidFor(paid)), 98);
});
