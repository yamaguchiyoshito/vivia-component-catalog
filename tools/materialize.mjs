import {download as pinnedFile} from './products.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = 'yamaguchiyoshito/vivia-ui';
const project = fileURLToPath(new URL('../', import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const groups = {
  'manifest.json': ['interface.css'],
  'runtime.json': ['ambient-clock.js', 'frames.js', 'fullscreen.js'],
  'controls.json': ['control.js', 'control.css', 'controls.css']
};

async function download(url) {
  if (url.startsWith('https://raw.githubusercontent.com/')) return pinnedFile(url);
  const response = await fetch(url, {signal: AbortSignal.timeout(30000)});
  if (!response.ok) throw Error('HTTP ' + response.status + ' for ' + url);
  return Buffer.from(await response.arrayBuffer());
}

export async function verifyRelease(pin, from, get = download) {
  const { version, commit, sha256 } = pin;
  assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-rc\.[1-9]\d*)?$/);
  assert.match(commit, /^[a-f0-9]{40}$/);
  const tag = 'v' + version;
  const active = Object.entries(groups).filter(([name]) => name !== 'controls.json' || version !== '0.2.0');
  const names = active.flatMap(([name, assets]) => [name, ...assets]);
  assert.deepEqual(Object.keys(sha256).sort(), [...names, 'SHA256SUMS'].sort(), 'unexpected asset list');

  // The filename allowlist is local. A manifest cannot introduce a path or URL.
  const files = {};
  await Promise.all(Object.keys(sha256).map(async name => {
    const body = from ? readFileSync(join(from, tag, name))
      : await get('https://github.com/' + repo + '/releases/download/' + tag + '/' + name);
    assert.equal(hash(body), sha256[name], tag + ' integrity: ' + name);
    files[name] = body;
  }));
  const sums = files.SHA256SUMS.toString().split('\n');
  for (const name of names) assert.ok(sums.includes(sha256[name] + '  ' + name), 'missing checksum: ' + name);

  const accepted = {};
  for (const [name, assets] of active) {
    if (!from) {
      const path = name === 'manifest.json' ? 'packages/tokens/manifest.json' : name;
      const fixed = await get('https://raw.githubusercontent.com/' + repo + '/' + commit + '/' + path);
      assert.deepEqual(fixed, files[name], 'commit mismatch: ' + name);
    }
    const info = JSON.parse(files[name]);
    assert.equal(info.schema, 1);
    assert.equal(info.name, 'vivia-ui');
    assert.equal(info.version, version);
    const entries = name === 'manifest.json' ? {[info.file]:info} : info.assets;
    assert.deepEqual(Object.keys(entries).sort(), [...assets].sort(), 'unexpected manifest entries');
    for (const asset of assets) {
      assert.equal(entries[asset].sha256, sha256[asset], 'manifest digest: ' + asset);
      assert.equal(entries[asset].bytes, files[asset].length, 'manifest size: ' + asset);
      accepted[asset] = files[asset];
    }
  }
  return accepted;
}

export async function materialize(root, from) {
  const pins = JSON.parse(readFileSync(join(root, 'ui.lock.json')));
  const slots = ['current', 'previous'];
  const releases = await Promise.all(slots.map(slot => verifyRelease(pins[slot], from)));

  // Build both trees before replacing the last good output. Keep staging outside public/.
  const temp = mkdtempSync(join(root, '.materialize-'));
  const output = join(root, 'public/ui'), old = join(temp, 'old');
  try {
    slots.forEach((slot, i) => {
      const dir = join(temp, 'ui', slot);
      mkdirSync(dir, {recursive:true});
      for (const [name, bytes] of Object.entries(releases[i])) writeFileSync(join(dir, name), bytes);
    });
    mkdirSync(join(root, 'public'), {recursive:true});
    if (existsSync(output)) renameSync(output, old);
    try {
      renameSync(join(temp, 'ui'), output);
    } catch (error) {
      if (existsSync(old)) renameSync(old, output);
      throw error;
    }
  } finally {
    rmSync(temp, {recursive:true, force:true});
  }
  return slots.map((slot, i) => [slot, pins[slot].version, Object.keys(releases[i]).length]);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert.ok(!args.length || (args.length === 2 && args[0] === '--from' && args[1]),
    'Usage: node tools/materialize.mjs [--from <mirror>]');
  console.log('VERIFIED_UI', await materialize(project, args[1]));
}
