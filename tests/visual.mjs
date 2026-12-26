import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';

const pins = JSON.parse(readFileSync(new URL('../ui.lock.json', import.meta.url)));
const reviewFile = new URL('../visual-approvals.json', import.meta.url);

// Compare all RGBA values and count any missing part of the original canvas.
export function difference(before, after) {
  const a = PNG.sync.read(before), b = PNG.sync.read(after);
  const width = Math.max(a.width, b.width), height = Math.max(a.height, b.height);
  if (a.width === b.width && a.height === b.height && a.data.equals(b.data)) return {pixels:0};
  const mask = new PNG({width, height});
  let pixels = 0;
  const color = (p,x,y) => x < p.width && y < p.height ? p.data.readUInt32BE((y*p.width+x)*4) : null;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (color(a,x,y) === color(b,x,y)) continue;
      mask.data.writeUInt32BE(0xde384aff, (y*width+x)*4);
      pixels++;
    }
  }
  return {pixels, mask:PNG.sync.write(mask)};
}

export function classify(row, reviews) {
  if (row.previous === null) return 'new';
  if (!row.pixels) return 'identical';
  const pair = reviews[row.id];
  return pair?.previous === row.previous && pair?.current === row.current ? 'approved' : 'changed';
}

async function capture(page, base, slot, row, unavailable) {
  const url = new URL('iframe.html', base);
  url.search = new URLSearchParams({id:'vivia--'+row.kind, viewMode:'story', edition:slot, tone:row.tone, still:'1'});
  await page.goto(url.href);
  const story = page.locator(`.catalog[data-ready="true"][data-edition="${slot}"][data-theme="${row.tone}"]`);
  await story.waitFor({state:'visible'});
  assert.equal(await story.getAttribute('data-state') === 'unavailable', unavailable, row.id+' / '+slot);
  let target = story.getByTestId('specimen');
  if (unavailable) {
    assert.equal(await target.locator('input, select, button, .world-control').count(), 0, 'missing release rendered controls');
    return null;
  }
  if (['fullscreen','motion'].includes(row.kind)) {
    assert.equal(await target.getByTestId('clock').getAttribute('data-playing'), 'false', 'clock must be stopped');
  }
  if (row.kind === 'fullscreen') {
    await target.getByTestId('fullscreen').click();
    target = story.locator('.mv-player.big');
    await target.waitFor();
    await page.mouse.move(0,0);
  }
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), row.id+' overflows');
  return target.screenshot({animations:'disabled', caret:'hide'});
}

export async function compareVisuals(browser, base, output) {
  const reviews = existsSync(reviewFile) ? JSON.parse(readFileSync(reviewFile)) : {};
  const report = {previous:pins.previous.version, current:pins.current.version,
    identical:0, new:0, approved:0, changed:0, rows:[]};
  mkdirSync(output, {recursive:true});
  for (const width of [390, 1440]) {
    const page = await browser.newPage({viewport:{width, height:960}, deviceScaleFactor:1});
    page.setDefaultTimeout(12000);
    try {
      for (const tone of ['day','night']) {
        for (const sample of ['tokens','reading','motion','motion-reduced','fullscreen','controls','forms']) {
          const [kind, mode] = sample.split('-');
          const reduced = mode === 'reduced';
          const id = `${kind}-${width}-${tone}${reduced ? '-reduced' : ''}`;
          const row = {id, kind, width, tone, reduced, pixels:null, previous:null};
          const isNew = (kind === 'controls' && !pins.previous.sha256['control.js']) ||
                        (kind === 'forms' && !pins.previous.sha256['controls.css']);
          await page.emulateMedia({reducedMotion: reduced ? 'reduce' : 'no-preference'});
          const previous = await capture(page, base, 'previous', row, isNew);
          const current = await capture(page, base, 'current', row, false);
          for (const [slot, png] of Object.entries({previous,current})) {
            if (!png) continue;
            writeFileSync(join(output, id+'-'+slot+'.png'), png);
            row[slot] = createHash('sha256').update(png).digest('hex');
          }
          if (previous) {
            const {pixels, mask} = difference(previous, current);
            row.pixels = pixels;
            if (pixels) writeFileSync(join(output, id+'-diff.png'), mask);
          }
          row.status = classify(row, reviews);
          report[row.status]++;
          report.rows.push(row);
        }
      }
    } finally {
      await page.close();
    }
  }
  writeFileSync(join(output, 'report.json'), JSON.stringify(report, null, 2)+'\n');
  const changed = report.rows.filter(row => row.status === 'changed').map(row => row.id);
  assert.equal(report.changed, 0, 'Unreviewed visual changes: '+changed.join(', '));
  return report;
}
