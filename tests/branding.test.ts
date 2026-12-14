import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createHash } from 'node:crypto';

function checkPng(path: string, size: number) {
  const bytes = readFileSync(path);
  assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [size, size], path);
  return bytes;
}

test('Brand masters are unchanged and serve distinct roles', () => {
  for (const [file, digest] of Object.entries({
    'app-icon': 'a05d5b65787652f51871236643778c070c9d5b2a72f3fb3d1025450b6e750197',
    'app-logo': 'ea7fd8f9f1b8e08df07cd17c20adbaae94de2dfe9ad61650b0b075864722695a',
  })) {
    assert.equal(createHash('sha256').update(checkPng('brand/' + file + '.png', 1254)).digest('hex'), digest);
  }
  assert.equal(checkPng('public/media/app-logo.png', 256)[25], 6);
});

test('Installation preserves app identity, square opaque icons and a separate maskable variant', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
  assert.equal(manifest.name, 'SAAT Business');
  assert.deepEqual([manifest.id, manifest.start_url, manifest.scope], ['./', './', './']);
  assert.deepEqual(manifest.icons.map((i: {src:string}) => i.src), ['icon-192.png','icon-512.png','icon-maskable.png']);
  assert.equal(manifest.icons[2].purpose, 'maskable');
  for (const icon of manifest.icons) {
    const size = parseInt(icon.sizes, 10);
    assert.equal(icon.sizes, size + 'x' + size);
    assert.equal(checkPng('public/' + icon.src, size)[25], 2);
  }
  const html = readFileSync('index.html', 'utf8');
  for (const size of [64,180]) {
    const file = 'icon-' + size + '.png';
    assert.ok(html.includes('./' + file));
    assert.equal(checkPng('public/' + file, size)[25], 2);
  }
});
