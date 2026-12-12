import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo, minuteLabel, offsetDay, recordedSales, supplies, total, walletBalances } from '../src/data.ts';
import { readReportScope, reportRows, searchReceipts, summarizeReport } from '../src/business-report.ts';
import { emptyVendingActivity, setCups } from '../src/coffee-noodle.ts';
import { fleetSummary, machineIssue } from '../src/fleet.ts';
import { machineRouteAllowed, ownerTransactions } from '../src/machine-access.ts';
import type { DeliveryAddress, Order } from '../src/models.ts';
import {
  advanceOrder, changeSupplyDelivery, mergeOrders, orderTotal, pricedCart, quoteSupplyDelivery, snapshotSupplyLine,
  supplyDepots, supplyOrderStages,
} from '../src/supply-orders.ts';
import { trialState } from '../src/service.ts';
import { markets } from '../src/markets.ts';

const today = '2026-12-12';
const demo = createDemo(today);

test('sales stop at the current UTC+7 minute including midnight and an exact sale time', () => {
  assert.equal(minuteLabel(0), '00:00');
  assert.equal(minuteLabel(23 * 60 + 59), '23:59');
  assert.ok(!recordedSales(demo.transactions, today, 0).some(row => row.day >= today));
  const sales = recordedSales(demo.transactions, today, 372);
  assert.ok(sales.some(row => row.day === today && row.time === '06:12'));
  assert.ok(sales.every(row => row.day < today || row.time <= '06:12'));
  const payment = demo.alerts.find(alert => alert.code === 'paymentAlert')!;
  assert.ok(sales.some(row => row.day === payment.day && row.payment === 'digital' && payment.destination === 'transaction/' + row.id));
});

test('compare through the same minute on the last day of both periods', () => {
  const sales = recordedSales(demo.transactions, today, 540);
  for (const period of ['today', 'week', 'month']) {
    const scope = readReportScope('period=' + period, 'KH', 'KHR', today);
    const report = summarizeReport(sales, demo.machines, scope, today, 540);
    const baseline = report.comparison!;
    assert.equal(baseline.until, '09:00');
    const previous = reportRows(sales, demo.machines, scope, baseline.dates);
    assert.ok(previous.some(row => row.day === baseline.dates[1] && row.time > '09:00'));
    assert.equal(total(previous.filter(row => row.day < baseline.dates[1] || row.time <= '09:00')).gross, baseline.amount);
  }
  const yesterday = readReportScope('period=yesterday', 'KH', 'KHR', today);
  assert.equal(summarizeReport(sales, demo.machines, yesterday, today, 540).comparison?.until, undefined);
});

test('payment mix and wallet earnings reconcile per market and currency, without shared machines', () => {
  for (const market of ['KH', 'VN', 'LA'] as const) {
    const { machines, transactions } = createDemo(today, 'normal', market);
    for (const currency of markets[market].currencies) {
      const sales = recordedSales(transactions, today, 637);
      const scope = readReportScope('period=today', market, currency, today);
      const { byPayment, sums } = summarizeReport(sales, machines, scope, today, 637);
      assert.equal(byPayment.cash.count + byPayment.digital.count, sums.count);
      assert.equal(byPayment.cash.owner + byPayment.digital.owner, sums.owner);
      if (markets[market].wallet) {
        const funds = walletBalances(ownerTransactions(sales, machines), today, currency, []);
        assert.equal(byPayment.digital.owner, funds.pending);
        assert.equal(funds.available, funds.settled);
      }
    }
  }
});

test('ranked drink sales use receipt names and reconcile with the scoped ledger', () => {
  const scope = readReportScope('kind=coffee&period=month', 'KH', 'KHR', today);
  const { menu, sums, rows } = summarizeReport(demo.transactions, demo.machines, scope, today);
  assert.equal(menu.length, 8);
  assert.equal(menu.reduce((sum, item) => sum + item.gross, 0), sums.gross);
  for (const [i, drink] of menu.entries()) {
    if (i) assert.ok(menu[i-1].quantity >= drink.quantity);
    assert.equal(total(rows.filter(row => row.itemName === drink.name)).gross, drink.gross);
  }
  const row = rows[0];
  assert.deepEqual(searchReceipts(rows, row.id.toLowerCase() + '  ' + row.machineId), [row]);
  assert.equal(searchReceipts(rows, 'missing-xyz').length, 0);
  assert.equal(searchReceipts(rows, ' '), rows);
});

test('fleet totals match daily machine details and the queue links each open issue once', () => {
  const { machines, tickets, transactions } = demo;
  const summary = fleetSummary(machines, tickets, emptyVendingActivity, transactions, today);
  assert.equal(summary.active.length, 2);
  assert.equal(summary.issues.get('WS-PH004')?.ticket?.id, 'SR-0512');
  assert.equal(summary.issues.get('SW-CM007')?.ticket?.id, 'SR-0501');
  assert.equal(summary.issues.get('DT-RK006')?.supply, 'detergent');
  for (const machine of machines) {
    const daily = total(transactions.filter(row => row.machineId === machine.id && row.day === today));
    assert.equal(summary.sales.get(machine.id)?.gross ?? 0, daily.gross);
    assert.equal(summary.sales.get(machine.id)?.count ?? 0, daily.count);
    if (machine.status === 'offline') assert.equal(summary.issues.get(machine.id)?.reason, 'offlineAlert');
  }
  const coffee = machines.find(item => item.kind === 'coffee')!;
  const empty = setCups(emptyVendingActivity, coffee, 0);
  assert.equal(machineIssue(coffee, empty, today)?.reason, 'cupsEmpty');
  assert.equal(machineIssue(coffee, setCups(empty, coffee, 50), today), undefined);
  assert.equal(machineIssue(machines[0], empty, today)?.due, offsetDay(today, 7));
});

test('shared viewer cannot create requests or see service records via a query string', () => {
  const ticket = { ...demo.tickets[0], machineId: 'SW-BK012' };
  const { active } = fleetSummary(demo.machines, [ticket], emptyVendingActivity, [], today);
  assert.equal(active.length, 0);
  assert.equal(machineRouteAllowed('service/new/SW-BK012?reason=connectivity', demo.machines), false);
  assert.equal(machineRouteAllowed('service/new/SW-CM007?reason=filterIssue', demo.machines), true);
});

const time = (step: number) => today + 'T10:0' + step + ':00+07:00';
function newOrder(market: 'KH'|'VN'|'LA'): Order {
  const currency = markets[market].currency;
  const lines = [snapshotSupplyLine(supplies[0], 2, currency)!];
  return { id: 'test', day: today, status: 'awaitingPayment', market, currency, address: 'Demo office',
    deliveryFee: quoteSupplyDelivery(lines, supplyDepots[market], market, currency),
    lines, events: [{ status: 'awaitingPayment', at: time(0) }] };
}

test('simulated payment and dispatch enforce market, exact amount, order of events and duplicate protection', () => {
  for (const market of ['KH','VN','LA'] as const) {
    let order = newOrder(market);
    const amount = orderTotal(order)!;
    assert.ok(amount > 0);
    assert.equal(advanceOrder(order, market === 'KH' ? 'VN' : 'KH', order.status, amount, time(1)), order);
    assert.equal(advanceOrder(order, market, order.status, amount + 1, time(1)), order);
    assert.equal(advanceOrder(order, market, order.status, amount, 'invalid'), order);
    assert.equal(advanceOrder(order, market, order.status, amount, today), order);
    for (const [index, next] of supplyOrderStages.slice(1).entries()) {
      const expected = order.status;
      const proof = next === 'delivered' ? 'data:image/jpeg;base64,/9j/2Q==' : undefined;
      order = advanceOrder(order, market, expected, amount, time(index + 1), proof);
      assert.equal(order.status, next);
      assert.equal(order.deliveryProof, proof);
      assert.equal(advanceOrder(order, market, expected, amount, time(index + 2)), order);
    }
    assert.equal(advanceOrder(order, market, 'delivered', amount, time(6)), order);
    assert.deepEqual(order.events!.map(event => event.status), supplyOrderStages);
  }
});

test('changing an unconfirmed delivery fee invalidates the previous simulated payment', () => {
  const placed = newOrder('KH');
  const amount = orderTotal(placed)!;
  const paid = advanceOrder(placed, 'KH', 'awaitingPayment', amount, time(1));
  const nearby: DeliveryAddress = { id: '1', name: 'Test', address: 'Other office', pin: supplyDepots.KH };
  assert.equal(changeSupplyDelivery(paid, nearby, 'KH', time(2)).status, 'pendingConfirmation');
  const distant = changeSupplyDelivery(paid, { ...nearby, pin: { lat: 12, lng: 104 } }, 'KH', time(2));
  assert.equal(distant.status, 'awaitingPayment');
  assert.notEqual(orderTotal(distant), amount);
  assert.equal(advanceOrder(distant, 'KH', 'awaitingPayment', amount, time(3)), distant);
  assert.equal(advanceOrder(distant, 'KH', 'awaitingPayment', orderTotal(distant)!, time(3)).status, 'pendingConfirmation');
});

test('repeat order preserves existing quantities and rejects partial or oversized carts', () => {
  const order = newOrder('KH');
  const id = order.lines[0].id;
  assert.deepEqual(pricedCart({ [id]: 4 }, order, supplies, 'USD'), { [id]: 6 });
  assert.equal(pricedCart({ [id]: 98 }, order, supplies, 'USD'), undefined);
  assert.equal(pricedCart({}, order, [], 'USD'), undefined);
  assert.equal(mergeOrders([demo.orders[0]], demo.orders).length, demo.orders.length);
  assert.equal(orderTotal({ ...order, lines: [{ id, quantity: 1 }] }), undefined);
});

test('fresh walkthroughs accept only supported country and language pairs', () => {
  assert.equal(trialState(''), undefined);
  assert.equal(trialState('trial=1&market=VN&lang=km')?.lang, 'vi');
  assert.equal(trialState('trial=1&market=KH&lang=en')?.lang, 'en');
  assert.equal(trialState('trial=1&market=LA')?.currency, 'LAK');
  assert.equal(trialState('trial=1&market=unknown')?.market, 'KH');
});
