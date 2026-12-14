import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  businessChoices,
  planBusiness,
  machineOptions,
  preset,
  consultation,
  selectedMachines,
} from '../src/setup-plan.ts';
import { templates } from '../src/portfolio.ts';
import { words } from '../src/owner-copy.ts';
import { scopedPath, resolveRoute } from '../src/workspaces.ts';

test('The shared planner covers every business and accepts existing store links', () => {
  assert.deepEqual([...businessChoices].sort(), [...templates].sort());
  assert.equal(planBusiness('home'), 'custom');
  assert.equal(planBusiness('missing'), undefined);
  for (const k of businessChoices) {
    assert.equal(planBusiness(k), k);
    const { main, extra } = machineOptions(k);
    assert.ok(main.length);
    assert.equal(new Set([...main, ...extra]).size, main.length + extra.length);
    const path = scopedPath('store/plan/' + k, 'wash');
    assert.equal(resolveRoute(path, { primary: 'home', enabled: ['home'] }), 'store/plan/' + k);
    const r = consultation(k, { [main[0]]: 2 }, '', '2026-12-13');
    assert.equal(r.product, k);
    assert.equal(r.quantity, 2);
  }
});
test('A mixed consultation keeps the actual counts and site separate from the business', () => {
  const counts = { wash: 2, dryer: 3, detergent: 1, mini: 1, water: 0 };
  const saved = consultation('wash', counts, '  Ou Thum  ', '2026-12-13');
  counts.wash = 1;
  assert.equal(saved.quantity, 7);
  assert.deepEqual(saved.machines, [
    { device: 'wash', quantity: 2 },
    { device: 'dryer', quantity: 3 },
    { device: 'detergent', quantity: 1 },
    { device: 'mini', quantity: 1 },
  ]);
  assert.equal(saved.note, 'Ou Thum');
  assert.equal(saved.type, 'consult');
  assert.equal(saved.closed, false);
  assert.ok(machineOptions('ev').extra.includes('detergent'));
  assert.ok(machineOptions('custom').main.includes('waterMeter'));
});
test('Empty, out of range and unsupported selections cannot create requests', () => {
  for (const counts of [{}, { ev: 0 }, { ev: 1.5 }, { ev: -1 }, { ev: 101 }, { ev: NaN }, { powerMeter: 2 }]) {
    assert.throws(() => consultation('ev', counts, '', '2026-12-13'));
  }
  assert.equal(consultation('ev', { ev: 100 }, 'a'.repeat(340), '2026-12-13').note.length, 300);
});
test('Preset quantities are editable and each language has the planner labels', () => {
  const counts = preset('wash', 1);
  assert.equal(counts.wash, 6);
  assert.equal(counts.dryer, 6);
  assert.equal(
    selectedMachines('wash', { ...counts, water: 0 }).some((v) => v.device === 'water'),
    false,
  );
  for (const lang of ['km', 'lo', 'vi', 'en'] as const)
    for (const key of [
      'chooseBusiness',
      'chooseMachines',
      'moreMachines',
      'packages',
      'calculator',
      'planIntro',
      'editMachines',
    ]) {
      assert.ok(words(lang)(key) && words(lang)(key) !== key);
    }
});
