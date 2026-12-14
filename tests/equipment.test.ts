import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { equipmentRequest, hardware, products, productText } from '../src/equipment.ts';

test('Every store machine has localized details and its own web-ready video and poster', () => {
  const movies = new Set<string>();
  for (const id of hardware) {
    const { name, pitch, site, setup, value } = products[id];
    for (const copy of [name, pitch, site, setup, value, ...Object.values(productText)]) {
      assert.equal(copy.length, 4);
      assert.ok(copy.every((text) => text.trim()));
    }
    const movie = readFileSync('public/showcase/' + id + '.mp4');
    assert.equal(movie.toString('ascii', 4, 8), 'ftyp');
    assert.ok(movie.indexOf('moov') > 0 && movie.indexOf('moov') < movie.indexOf('mdat'));
    movies.add(movie.toString('base64'));
    assert.equal(readFileSync('public/showcase/' + id + '.webp').toString('ascii', 8, 12), 'WEBP');
  }
  assert.equal(movies.size, 8);
});
test('Consultation keeps exactly one chosen product and the correct setup category', () => {
  const expected = {
    water: 'water',
    ice: 'ice',
    coffee: 'cafe',
    wash: 'wash',
    detergent: 'wash',
    ev: 'ev',
    powerMeter: 'custom',
    waterMeter: 'custom',
  };
  for (const id of hardware) {
    const request = equipmentRequest(id, 3, '  Sample site  ', '2026-12-14');
    assert.equal(request.product, expected[id]);
    assert.equal(request.type, 'consult');
    assert.equal(request.note, 'Sample site');
    assert.equal(request.quantity, 3);
    assert.deepEqual(request.machines, [{ device: id, quantity: 3 }]);
    for (const qty of [0, -1, 1.25, 101, NaN]) assert.throws(() => equipmentRequest(id, qty, '', '2026-12-14'));
  }
});
