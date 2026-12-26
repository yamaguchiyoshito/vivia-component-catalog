import test from 'node:test';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { difference, classify } from './visual.mjs';

function image(width, height, rgba = 0xf0f0f0ff) {
  const png = new PNG({width,height});
  png.data.writeUInt32BE(rgba, 0);
  return PNG.sync.write(png);
}

test('a single channel step, alpha change or missing pixel fails exact comparison', () => {
  const base = image(2,1);
  assert.equal(difference(base,base).pixels, 0);
  for (const changed of [image(2,1,0xf0f0f1ff), image(2,1,0xf0f0f0fe), image(1,1)]) {
    const {pixels,mask} = difference(base,changed);
    assert.equal(pixels, 1);
    assert.equal(PNG.sync.read(mask).width, 2);
  }
  assert.equal(difference(base,image(1,2)).pixels, 2);
});

test('a review only matches one sample with both original image hashes', () => {
  const row = {id:'motion-390-day',previous:'before',current:'after',pixels:1};
  const reviews = {[row.id]:{previous:'before',current:'after'}};
  assert.equal(classify(row, reviews), 'approved');
  for (const change of [{previous:'other'}, {current:'other'}, {id:'forms-390-night'}]) {
    assert.equal(classify({...row,...change}, reviews), 'changed');
  }
  assert.equal(classify({...row,pixels:0}, reviews), 'identical');
  assert.equal(classify({...row,previous:null,pixels:null}, reviews), 'new');
});
