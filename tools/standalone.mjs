import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const output = process.argv[2];
if (!output) throw new Error('Provide an output HTML path.');
const root = new URL('../', import.meta.url);
const bundle = await build({
  root: fileURLToPath(root), base: '/',
  build: { write: false, modulePreload: false, rolldownOptions: { output: { codeSplitting: false } } },
});
const files = new Map(bundle.output.map(file => [file.fileName, file.type === 'chunk' ? file.code : file.source]));
const media = new URL('public/', root);
const get = async (path) => {
  const relative = path.replace(/^\//, '');
  const bundled = files.get(relative);
  return bundled === undefined ? readFile(new URL(relative, media)) : Buffer.from(bundled);
};
const entry = (await get('index.html')).toString();
const script = entry.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/);
const stylesheet = entry.match(/<link[^>]+href="([^"]+\.css)"[^>]*>/);
if (!script || !stylesheet) throw new Error('Build the Vite release first.');
const inline = (mime, content) => 'data:' + mime + ';base64,' + content.toString('base64');

let css = (await get(stylesheet[1])).toString();
for (const [file, type] of [['agents.webp','image/webp'],['products.jpg','image/jpeg'],['khmer-regular.ttf','font/ttf'],['khmer-bold.ttf','font/ttf']]) {
  const name = '/media/' + file;
  css = css.replaceAll(name, inline(type, await get(name)));
}
const inlineAssets = { '/media/app-logo.png': inline('image/png', await get('/media/app-logo.png')) };
for (const file of await readdir(new URL('media/qr/', media))) {
  const url = '/media/qr/' + file;
  inlineAssets[url] = inline('image/png', await get(url));
}
for (const file of await readdir(new URL('media/coffee/', media))) {
  const url = '/media/coffee/' + file;
  inlineAssets[url] = inline('image/jpeg', await get(url));
}
const js = (await get(script[1])).toString().replace(/<\/script/gi, '<\\/script');
const fontLicense = await get('/media/FONT-NOTICE.txt').then(b => b.toString()) + await get('/media/APACHE-2.0.txt').then(b => b.toString());
const html = entry.replace(/<link rel="manifest"[^>]+>/g, '')
  .replace('./icon-64.png', inline('image/png', await get('/icon-64.png')))
  .replace('./icon-180.png', inline('image/png', await get('/icon-180.png')))
  .replace(script[0], () => '<script>window.__SAAT_INLINE_ASSETS__=' + JSON.stringify(inlineAssets) + '</script>')
  .replace(stylesheet[0], () => '<style>' + css + '</style>')
  .replace('</head>', () => '<!--\n' + fontLicense + '\n--></head>')
  .replace('</body>', () => '<script type="module">' + js + '</script></body>');
await writeFile(output, html);
