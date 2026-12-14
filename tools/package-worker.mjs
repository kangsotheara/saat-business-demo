// Build after npm run build. The normal Vite output is still suitable for a static mirror.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
const root = process.argv[2] || 'worker-build';
if (existsSync(root + '/index.html') || root === 'dist') throw Error('Use a separate worker output folder');
const read = (path) => readFileSync('dist/' + path);
const manifest = JSON.parse(read('demo-revision.json'));
if (!manifest.source) throw Error('Build from clean sources before packaging');
const assets = Object.create(null);
const types = {
  txt: 'text/plain; charset=utf-8',
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'text/javascript',
  jpg: 'image/jpeg',
  png: 'image/png',
  svg: 'image/svg+xml',
  ttf: 'font/ttf',
  json: 'application/json',
  webmanifest: 'application/manifest+json',
  woff2: 'font/woff2',
  webp: 'image/webp',
  mp4: 'video/mp4',
};
for (const [path, hash] of Object.entries({ ...manifest.files, 'demo-revision.json': null })) {
  const content = read(path);
  if (hash && createHash('sha256').update(content).digest('hex') !== hash) throw Error('Build mismatch ' + path);
  const zip = gzipSync(content, { level: 9 }),
    compressed = !path.endsWith('.mp4') && zip.length < content.length * 0.92;
  const type = types[path.split('.').at(-1)];
  if (!type) throw Error('Missing content type ' + path);
  assets['/' + path] = [type, compressed, (compressed ? zip : content).toString('base64')];
}
const worker = readFileSync('tools/serve.mjs', 'utf8');
mkdirSync(root + '/server', { recursive: true });
writeFileSync(root + '/server/index.js', 'const assets=' + JSON.stringify(assets) + ';\n' + worker);
console.log(Object.keys(assets).length, 'files packaged from', manifest.source);
