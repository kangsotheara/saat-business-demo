import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemo } from '../src/data.ts';
import { demoService, defaultState, switchMarket, trialState } from '../src/service.ts';
import { configure, preferences, resolveRoute, scopedPath } from '../src/workspaces.ts';

test('First launch keeps the fleet in focus and routes uninstalled deep links to details', () => {
  const prefs = preferences(defaultState);
  assert.deepEqual(prefs, { enabled: ['home'], primary: 'home' });
  assert.equal(resolveRoute('', prefs), 'home');
  assert.equal(resolveRoute('wash/machines', prefs), 'store/wash');
  assert.equal(resolveRoute('overview', prefs), 'home');
  assert.equal(resolveRoute('store', prefs), 'store');
  assert.equal(configure(defaultState, 'wash', 'primary'), defaultState);
});

test('Retired selections and bookmarks fall back to enabled businesses', () => {
  const old = JSON.parse('{"enabled":["property","wash"],"primary":"property"}');
  const prefs = preferences({ ...defaultState, workspaces: { KH: old } });
  assert.deepEqual(prefs, { enabled: ['wash'], primary: 'wash' });
  for (const path of ['property/bills', 'estate/machines']) assert.equal(resolveRoute(path, prefs), 'wash');
  for (const path of [
    'store/property',
    'store/plan/property',
    'store/analysis',
    'store/opportunities?x=1',
    'store/link/new/property',
  ])
    assert.equal(resolveRoute(path, prefs), 'store');
  assert.equal(preferences(trialState('?trial=1&try=property')!).primary, 'home');
  assert.deepEqual(preferences(trialState('?trial=1&try=tour')!).enabled, ['home', 'wash', 'ev', 'unit-car']);
});

test('Primary workspace is protected and settings are independent for each market', () => {
  const active = configure(defaultState, 'ev', 'activate');
  const primary = configure(active, 'ev', 'primary');
  assert.equal(configure(primary, 'ev', 'disable'), primary);
  const evOnly = configure(primary, 'home', 'disable');
  assert.equal(resolveRoute('', preferences(evOnly)), 'ev');
  assert.equal(resolveRoute('profile', preferences(evOnly)), 'ev/profile');
  assert.equal(resolveRoute('home', preferences(evOnly)), 'store/home');
  const vn = configure(switchMarket(evOnly, 'VN'), 'wash', 'activate');
  assert.deepEqual(preferences(vn).enabled, ['home', 'wash']);
  assert.deepEqual(preferences(switchMarket(vn, 'LA')).enabled, ['home']);
  assert.deepEqual(preferences(switchMarket(vn, 'KH')), { enabled: ['ev'], primary: 'ev' });
});

test('Temporary demos select the requested workspace without changing account defaults', () => {
  const preview = trialState('?trial=1&market=VN&lang=en&try=ev')!;
  assert.equal(preview.market, 'VN');
  assert.equal(preview.lang, 'en');
  assert.equal(preferences(preview).primary, 'ev');
  assert.equal(preferences(defaultState).primary, 'home');
  assert.equal(trialState('?try=ev'), undefined);
  assert.equal(preferences(trialState('?trial=1&try=invalid')!).primary, 'home');
});

test('Focused routes stay within the business until switching', () => {
  assert.equal(scopedPath('home', 'wash'), 'wash');
  assert.equal(scopedPath('analytics?tab=1', 'ev'), 'ev/analytics?tab=1');
  assert.equal(scopedPath('store/manage', 'wash'), 'store/manage');
  assert.equal(scopedPath('/home', 'ev'), 'home');
});

import {
  addBranch,
  connect,
  expandFleet,
  forecast,
  launch,
  locationRecord,
  markedSales,
  narrow,
  register,
  transfer,
  unitSites,
} from '../src/portfolio.ts';
import { marketLocations, total } from '../src/data.ts';
import { readReportScope, reportRows } from '../src/business-report.ts';

const date = '2026-12-13';
function fixture() {
  const state = trialState('?trial=1&market=KH&lang=en&try=tour')!;
  const demo = createDemo(date);
  const { machines, transactions } = expandFleet(state, demo.machines, demo.transactions, date);
  const r = register(state);
  const all = {
    ...demo,
    machines,
    locations: [...marketLocations('KH'), ...state.customLocations],
    supplies: [],
    transactions: markedSales(r, machines, transactions),
  };
  const { enabled } = preferences(state);
  return { state, r, all, enabled };
}
test('Mixed business assignments partition revenue without double counting across a shared site', () => {
  const { all, r, enabled } = fixture();
  const groups = enabled.map((id) => narrow(all, r, enabled, id, ''));
  const combined = narrow(all, r, enabled, 'overview', '');
  assert.equal(new Set(combined.machines.map((m) => m.id)).size, combined.machines.length);
  assert.equal(new Set(combined.transactions.map((row) => row.id)).size, combined.transactions.length);
  assert.equal(groups.flatMap((b) => b.machines).length, combined.machines.length);
  assert.equal(groups.flatMap((b) => b.transactions).length, combined.transactions.length);
  for (const c of ['KHR', 'USD']) {
    const gross = (rows: typeof combined.transactions) => total(rows.filter((row) => row.currency === c)).gross;
    assert.equal(
      groups.reduce((n, g) => n + gross(g.transactions), 0),
      gross(combined.transactions),
    );
  }
  const mixed = narrow(all, r, enabled, 'overview', 'sample-ev');
  assert.deepEqual(new Set(mixed.transactions.map((row) => row.unit)), new Set(['ev', 'unit-car']));
  const wash = narrow(all, r, enabled, 'wash', '');
  assert.deepEqual(
    new Set(wash.machines.map((m) => m.device)),
    new Set(['wash', 'dryer', 'coffee', 'detergent', 'water']),
  );
  assert.equal(unitSites(r, enabled, 'wash', all).length, 2);
  assert.equal(narrow(all, r, enabled, 'wash', 'tk').machines.length, 2);
});
test('Moving a coffee machine twice keeps original transactions, branch drill-down and current controls separate', () => {
  const { all, state, enabled } = fixture();
  const m = all.machines.find((m) => m.id === 'SWASH-107')!;
  const first = transfer(state, m, 'ev', 'sample-ev', date + 'T09:30');
  const second = transfer(first, { ...m, location: 'sample-ev' }, 'home', 'tk', date + 'T10:00');
  const machines = all.machines.map((a) => (a.id === m.id ? { ...a, location: 'tk' } : a));
  const r = register(second);
  const rows = markedSales(
    r,
    machines,
    ['09:30', '09:31', '10:01'].map((time, i) => ({
      ...all.transactions[0],
      currency: 'KHR' as const,
      day: date,
      id: String(i),
      machineId: m.id,
      time,
    })),
  );
  assert.deepEqual(
    rows.map((row) => [row.unit, row.site]),
    [
      ['wash', 'sample-wash'],
      ['ev', 'sample-ev'],
      ['home', 'tk'],
    ],
  );
  const data = { ...all, machines, transactions: rows };
  const shop = narrow(data, r, enabled, 'wash', 'sample-wash');
  assert.ok(!shop.machines.some((a) => a.id === m.id));
  const ledger = narrow(data, r, enabled, 'wash', 'sample-wash', true);
  const filter = readReportScope('period=today&location=sample-wash', 'KH', 'KHR', date);
  assert.deepEqual(
    reportRows(ledger.transactions, ledger.machines, filter, [date, date]).map((row) => row.id),
    ['0'],
  );
  assert.equal(
    reportRows(ledger.transactions, ledger.machines, { ...filter, location: 'tk' }, [date, date]).length,
    0,
  );
  assert.equal(register(state).moves[m.id], undefined);
});
test('A second laundry can start empty and connect equipment at two shared sites with no invented receipts', () => {
  const { all, state } = fixture();
  const location = locationRecord('my-location', 'Market');
  const created = launch(state, 'unit-one', 'wash', 'Wash 2', location, false, true, date);
  const more = addBranch(created, 'unit-one', all.locations[0], false);
  const paired = connect(more, 'coffee', 'DEMO-COFFEE', 'unit-one', 'tk', date);
  assert.equal(connect(paired, 'coffee', 'DEMO-COFFEE', 'unit-one', 'tk', date), paired);
  const demo = createDemo(date);
  const expanded = expandFleet(paired, demo.machines, demo.transactions, date);
  assert.equal(expanded.machines.filter((m) => m.id === 'DEMO-COFFEE').length, 1);
  assert.equal(expanded.transactions.filter((row) => row.machineId === 'DEMO-COFFEE').length, 0);
  assert.equal(register(paired).units['unit-one']!.sites.length, 2);
  assert.equal(scopedPath('analytics', 'unit-one'), 'unit-one/analytics');
  assert.equal(resolveRoute('unit-one/machines', preferences(paired)), 'unit-one/machines');
});
test('Delegated equipment cannot be moved and each market has its own business register', () => {
  const { all, state } = fixture();
  for (const m of all.machines.filter((m) => m.delegatedRole))
    assert.equal(transfer(state, m, 'ev', 'tk', date + 'T09:00'), state);
  const vn = switchMarket(state, 'VN');
  assert.equal(register(vn).added.length, 0);
  assert.deepEqual(register(switchMarket(vn, 'KH')), register(state));
});
test('The calculator distinguishes costs, gross sales and nonpositive monthly returns', () => {
  assert.deepEqual(forecast(9500, 30, 1.5, 120), { gross: 1350, net: 1230, months: 8 });
  assert.equal(forecast(9500, 30, 1.5, 1350).months, null);
  assert.equal(forecast(9500, 0, 1.5, 120).months, null);
});

test('Restore equipment and receipt history without retired building filters', (t) => {
  const saved = {
    ...defaultState,
    lang: 'en',
    workspaces: { KH: { enabled: ['wash', 'property'], primary: 'wash' } },
    customLocations: [{ id: 'building-1' }, { id: 'local' }],
    machineLocations: { A: 'building-1', B: 'local' },
    registers: {
      KH: {
        units: { property: { sites: ['building-1'] }, wash: { sites: ['local', 'building-1'] } },
        assigned: { A: 'property', B: 'wash' },
        added: [{ id: 'C', unit: 'property', site: 'building-1' }],
        filters: { property: 'building-1', overview: 'building-1', wash: 'local' },
        moves: { B: [{ unit: 'property', site: 'building-1', until: '2026-10-01T10:00' }] },
        expenses: [],
      },
    },
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => JSON.stringify(saved) },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const state = demoService.read();
  assert.deepEqual(preferences(state), { primary: 'wash', enabled: ['wash', 'home'] });
  assert.deepEqual(state.customLocations, [{ id: 'local' }]);
  assert.deepEqual(state.machineLocations, { A: null, B: 'local' });
  const r = state.registers!.KH!;
  assert.deepEqual(r.assigned, { A: 'home', B: 'wash' });
  assert.deepEqual(r.filters, { wash: 'local' });
  assert.deepEqual(r.units, { wash: { sites: ['local'] } });
  assert.deepEqual(r.moves.B, [{ unit: 'home', site: null, until: '2026-10-01T10:00' }]);
  assert.deepEqual(r.added, [{ id: 'C', unit: 'home', site: null }]);
});
