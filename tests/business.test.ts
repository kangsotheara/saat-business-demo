import assert from 'node:assert/strict';
import test from 'node:test';
import { businessDay, createDemo, dateRange, offsetDay, selectTransactions, total, walletBalances } from '../src/data.ts';

const today='2026-12-10';
const data=createDemo(today);

test('uses Phnom Penh rather than UTC business days',()=>{
  assert.equal(businessDay(new Date('2026-12-09T17:00:00Z')),today);
  assert.equal(businessDay(new Date('2026-12-09T16:59:59Z')),'2026-12-09');
  assert.deepEqual(dateRange('lastMonth',today),['2026-11-01','2026-11-30']);
});

test('provides sixteen unique machines and continuous records for every demo machine with sales',()=>{
  assert.equal(new Set(data.machines.map(item=>item.id)).size,16);
  assert.equal(new Set(data.transactions.map(row=>row.id)).size,data.transactions.length);
  const dates=[...new Set(data.transactions.map(row=>row.day))];
  assert.equal(dates[0],today);
  for (const machine of data.machines) {
    const days = [...new Set(data.transactions.filter(row => row.machineId === machine.id).map(row => row.day))];
    if (machine.kind === 'noodle') { assert.deepEqual(days, []); continue; }
    assert.equal(days[0], today);
    assert.equal(days.at(-1), machine.installed);
    days.forEach((day, index) => assert.equal(day, offsetDay(today, -index)));
  }
});

test('daily report and machine subtotals reconcile for both currencies',()=>{
  for(const currency of ['USD','KHR'] as const){
    const rows=selectTransactions(data.transactions,currency,[today,today]);
    const sums=total(rows);
    assert.ok(rows.length>0);
    assert.equal(sums.gross,sums.cash+sums.digital);
    assert.equal(sums.gross,data.machines.reduce((sum,machine)=>sum+total(selectTransactions(data.transactions,currency,[today,today],machine.id)).gross,0));
    for(const row of rows){
      const owner=data.machines.find(item=>item.id===row.machineId)!;
      assert.equal(row.owner,Math.round(row.gross*owner.share/100));
      assert.equal(row.currency,owner.currency);
    }
  }
});

test('wallet excludes cash and reserves withdrawals in the same currency',()=>{
  const USD=walletBalances(data.transactions,today,'USD',[{currency:'USD',amount:500},{currency:'KHR',amount:30000}]);
  assert.equal(USD.available,USD.settled-500);
  assert.ok(USD.pending>0);
  assert.equal(USD.earnings,USD.settled+USD.pending);
  const KHR=walletBalances(data.transactions,today,'KHR',[]);
  assert.ok(KHR.earnings>KHR.settled+KHR.pending);
  for(const row of USD.settledRows)assert.ok(row.day<today&&row.currency==='USD'&&row.payment==='digital');
});

test('offline demo has independent attention status and empty demo has no activity',()=>{
  const offline=createDemo(today,'offline');
  assert.ok(offline.machines.filter(item=>item.status==='offline').length>data.machines.filter(item=>item.status==='offline').length);
  assert.ok(offline.machines.some(item=>item.status==='offline'&&!item.attention));
  const machine=offline.machines.find(item=>item.status==='offline')!;
  assert.ok(offline.transactions.some(row=>row.day===today&&row.machineId===machine.id&&row.payment==='cash'));
  assert.deepEqual(createDemo(today,'empty'),{machines:[],transactions:[],orders:[],tickets:[],alerts:[]});
});

test('seed alerts point to records or screens in the shared model',()=>{
  for(const alert of data.alerts){
    const [route,id]=alert.destination.split('/');
    if(route==='machine') assert.ok(data.machines.some(item=>item.id===id));
    if(route==='transaction') assert.ok(data.transactions.some(item=>item.id===id));
    if(route==='ticket') assert.ok(data.tickets.some(item=>item.id===id));
    if(route==='order') assert.ok(data.orders.some(item=>item.id===id));
  }
});
