// Record the version of the inputs and exact output. No publication or credentials.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

function git(...args) {
  try { return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
  catch { return null; }
}
const files = {};
function scan(dir, prefix = '') {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name, 'en'))) {
    const name = prefix + entry.name;
    if (name === 'demo-revision.json') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) scan(path, name + '/');
    else if (entry.isFile()) files[name] = createHash('sha256').update(readFileSync(path)).digest('hex');
    else throw new Error('Unexpected file type in dist');
  }
}
scan('dist');
if (!files['index.html']) throw new Error('No built index.html');
const head = git('rev-parse', 'HEAD');
const clean = git('rev-parse','--show-prefix') === '' && git('status','--porcelain','--untracked-files=normal') === '';
const source = clean && /^[a-f0-9]{40}$/.test(head ?? '') ? head : null;
const version = JSON.parse(readFileSync('package.json','utf8')).version;
const receipt = { schema: 1, version, source, files };
writeFileSync('dist/demo-revision.json', JSON.stringify(receipt, null, 2) + '\n');
if (!source) console.warn('Preview only. Commit changes and rebuild from a clean checkout before publishing.');
