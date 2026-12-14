import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chapters, elapsed } from '../src/lessons.ts';
import { machineOptions } from '../src/setup-plan.ts';

const catalog = JSON.parse(readFileSync('public/lessons/catalog.json', 'utf8'));
const list = (target: string) => chapters(catalog, target).flatMap((g) => g.lessons.map((l) => l.id));
test('Each supported machine has grouped lessons, scoped separately from business videos', () => {
  for (const key of [...machineOptions('custom').main, 'other']) {
    const groups = chapters(catalog, key);
    assert.ok(groups.length >= 2, key);
    assert.ok(groups.every((g) => g.lessons.length > 0));
    assert.ok(list(key).every((id) => !list('business').includes(id)));
  }
  assert.ok(list('water').includes('filters'));
  assert.ok(list('ice').includes('filters'));
  assert.ok(!list('ev').includes('filters'));
  assert.ok(list('ev').includes('charge'));
  assert.ok(list('business').includes('mix'));
});
test('Bundled video files have fast start, unique IDs, thumbnails and timed captions', () => {
  const ids = new Set();
  for (const lesson of catalog.lessons) {
    assert.ok(!ids.has(lesson.id));
    ids.add(lesson.id);
    assert.ok(lesson.title.every(Boolean));
    assert.ok(lesson.poster || Number.isInteger(lesson.art));
    if (!lesson.src.startsWith('./lessons/')) continue;
    const bytes = readFileSync('public/' + lesson.src.slice(2));
    assert.equal(bytes.toString('ascii', 4, 8), 'ftyp');
    assert.ok(bytes.indexOf('moov') > 0 && bytes.indexOf('moov') < bytes.indexOf('mdat'));
    let previous = -1;
    for (const c of lesson.captions ?? []) {
      assert.ok(c.at > previous && c.at < lesson.seconds);
      assert.equal(c.text.length, 4);
      assert.ok(c.text.every(Boolean));
      previous = c.at;
    }
  }
  assert.equal(elapsed(65), '1:05');
});
test('Invalid rows are isolated and new HTTPS lessons can be added without a component change', () => {
  const sample = {
    ...catalog.lessons[0],
    targets: ['coffee'],
    src: 'https://example.org/sample.mp4',
    poster: 'https://example.org/sample.jpg',
  };
  const lessons = [
    null,
    {},
    { ...sample, src: 'javascript:bad' },
    sample,
    sample,
    { ...sample, group: 'missing', id: 'other' },
  ];
  assert.equal(chapters({ ...catalog, lessons }, 'coffee')[0].lessons.length, 1);
  assert.throws(() => chapters(null, 'water'));
});
