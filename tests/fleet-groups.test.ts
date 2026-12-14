import assert from 'node:assert/strict';
import test from 'node:test';
import { createDemo } from '../src/data.ts';
import { groupMachines } from '../src/fleet.ts';
import type { Machine } from '../src/models.ts';

const sample = createDemo('2026-12-14').machines[0];

test('A device subtype takes precedence over its shared machine kind', () => {
  const machines: Machine[] = [
    { ...sample, id: 'D1', kind: 'wash', device: 'dryer' },
    { ...sample, id: 'W1', kind: 'wash', device: 'wash' },
    { ...sample, id: 'D2', kind: 'wash', device: 'dryer' },
    { ...sample, id: 'W2', kind: 'wash', device: undefined },
  ];
  const groups = groupMachines(machines, new Set<string>());
  assert.deepEqual(
    groups.map((g) => [g.category, g.machines.map((m) => m.id)]),
    [
      ['dryer', ['D1', 'D2']],
      ['wash', ['W1', 'W2']],
    ],
  );
});

test('Group summaries count only matching rows and allow online machines to need attention', () => {
  const machines: Machine[] = [
    { ...sample, id: 'A', kind: 'water', status: 'online', delegatedRole: 'viewer' },
    { ...sample, id: 'B', kind: 'water', status: 'offline' },
  ];
  const [group] = groupMachines(machines, new Set(['A', 'B', 'out-of-scope']));
  assert.equal(group.online, 1);
  assert.equal(group.attention, 2);
  assert.equal(group.machines[0].delegatedRole, 'viewer');
  assert.deepEqual(groupMachines([], new Set(['A'])), []);
});

test('A long category cannot push other groups beyond the first page', () => {
  const machines: Machine[] = Array.from({ length: 30 }, (_, i) => ({
    ...sample,
    id: String(i),
    kind: i === 29 ? 'coffee' : 'water',
  }));
  const groups = groupMachines(machines, new Set(['27', '29']));
  assert.deepEqual(
    groups.map((g) => [g.category, g.machines.length, g.attention]),
    [
      ['water', 29, 1],
      ['coffee', 1, 1],
    ],
  );
});

for (const market of ['KH', 'VN', 'LA'] as const) {
  test(market + ' fleet grouping preserves every matching machine exactly once', () => {
    const { machines } = createDemo('2026-12-14', 'normal', market);
    const groups = groupMachines(machines, new Set<string>());
    assert.deepEqual(groups.flatMap((g) => g.machines.map((m) => m.id)).sort(), machines.map((m) => m.id).sort());
    assert.equal(
      groups.reduce((n, g) => n + g.online, 0),
      machines.filter((m) => m.status === 'online').length,
    );
  });
}
