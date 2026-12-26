import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { materialize, verifyRelease } from '../tools/materialize.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const runtime = ['ambient-clock.js', 'frames.js', 'fullscreen.js'];
const controls = ['control.js', 'control.css', 'controls.css'];

function example(version, edit = () => {}) {
  const files = {};
  const meta = {schema:1, name:'vivia-ui', version};
  function entry(name) {
    const bytes = files[name] = Buffer.from(version + '/' + name);
    return {sha256:hash(bytes), bytes:bytes.length};
  }
  function manifest(name, fields) {
    const info = {...meta, ...fields};
    edit(name, info);
    files[name] = Buffer.from(JSON.stringify(info));
  }
  const entries = names => Object.fromEntries(names.map(name => [name, entry(name)]));
  manifest('manifest.json', {file:'interface.css', ...entry('interface.css')});
  manifest('runtime.json', {assets:entries(runtime)});
  if (version !== '0.2.0') manifest('controls.json', {assets:entries(controls)});
  const sha256 = Object.fromEntries(Object.entries(files).map(([name, body]) => [name, hash(body)]));
  files.SHA256SUMS = Buffer.from(Object.entries(sha256).map(([name,sum]) => sum + '  ' + name + '\n').join(''));
  sha256.SHA256SUMS = hash(files.SHA256SUMS);
  return {pin:{version, commit:'a'.repeat(40), sha256}, files};
}

test('offline mirrors serve only approved assets and never mix slots on failure', async t => {
  const root = mkdtempSync(join(tmpdir(), 'catalog-mirror-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const lock = {};
  for (const [slot,version] of [['current','0.3.0'], ['previous','0.2.0']]) {
    const {pin, files} = example(version);
    lock[slot] = pin;
    const dir = join(root, 'v' + version);
    mkdirSync(dir);
    for (const [name, bytes] of Object.entries(files)) writeFileSync(join(dir,name), bytes);
    writeFileSync(join(dir,'controls-demo.html'), 'not part of the catalog');
  }
  writeFileSync(join(root, 'ui.lock.json'), JSON.stringify(lock));
  await materialize(root, root);
  const output = join(root,'public/ui');
  const shared = ['interface.css', ...runtime];
  assert.deepEqual(readdirSync(join(output,'current')).sort(), [...shared,...controls].sort());
  assert.deepEqual(readdirSync(join(output,'previous')).sort(), shared.sort());
  writeFileSync(join(root,'v0.2.0/frames.js'),'modified');
  await assert.rejects(materialize(root,root), /integrity: frames.js/);
  for (const slot of Object.keys(lock)) {
    assert.equal(readFileSync(join(output,slot,'frames.js'),'utf8'), lock[slot].version + '/frames.js');
  }
});

test('release descriptors must match their pinned repository commit', async () => {
  const {pin, files} = example('0.3.0');
  const get = url => files[url.split('/').at(-1)];
  const assets = await verifyRelease(pin, null, get);
  assert.deepEqual(assets['control.js'], files['control.js']);
  await assert.rejects(verifyRelease(pin, null, url =>
    url.includes('/' + pin.commit + '/') ? Buffer.from('changed') : get(url)), /commit mismatch/);
  pin.sha256['../wrong.js'] = '0'.repeat(64);
  await assert.rejects(verifyRelease(pin, null, () => assert.fail('unexpected request')), /asset list/);
});

test('even a re-pinned manifest cannot lie about its version, size or file set', async () => {
  for (const mutate of [
    info => { info.version = '0.1.0'; },
    info => { info.assets['control.js'].bytes++; },
    info => { info.assets['../../other.js'] = {}; }
  ]) {
    const {pin, files} = example('0.3.0', (name,info) => {
      if (name === 'controls.json') mutate(info);
    });
    await assert.rejects(verifyRelease(pin, null, url => files[url.split('/').at(-1)]), assert.AssertionError);
  }
});

test('release candidates use an exact RC tag without aliases or ranges', async () => {
  const {pin, files} = example('0.4.0-rc.1');
  await verifyRelease(pin, null, url => files[url.split('/').at(-1)]);
  for (const version of ['latest', '^0.4.0', '0.4.0-rc.x']) {
    await assert.rejects(verifyRelease({...pin,version}, null, () => assert.fail('unexpected request')), /match/);
  }
});
