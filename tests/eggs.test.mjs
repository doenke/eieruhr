import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eggTime, SIZES, DONENESS, START } from '../eggs.js';

test('reference values for a medium egg from the fridge', () => {
  assert.equal(eggTime({ size: 'M', doneness: 'weich', count: 1 }).seconds, 300);
  assert.equal(eggTime({ size: 'M', doneness: 'wachsweich', count: 1 }).seconds, 390);
  assert.equal(eggTime({ size: 'M', doneness: 'hart', count: 1 }).seconds, 570);
});

test('bigger eggs take longer, warmer eggs are faster', () => {
  for (const doneness of Object.keys(DONENESS)) {
    const times = Object.keys(SIZES).map((size) => eggTime({ size, doneness, count: 1 }).seconds);
    assert.deepEqual([...times].sort((a, b) => a - b), times);
    assert.ok(eggTime({ doneness, start: 'zimmer', count: 1 }).seconds < eggTime({ doneness, count: 1 }).seconds);
  }
});

test('many eggs get a surcharge', () => {
  assert.equal(eggTime({ count: 4 }).extra, 0);
  assert.equal(eggTime({ count: 5 }).extra, 30);
  assert.equal(eggTime({ count: 10 }).extra, 60);
});

test('all combinations stay in a sane range and on 10 s steps', () => {
  for (const size of Object.keys(SIZES)) for (const doneness of Object.keys(DONENESS))
    for (const start of Object.keys(START)) for (let count = 1; count <= 10; count++) {
      const { seconds } = eggTime({ size, doneness, start, count });
      assert.ok(seconds >= 180 && seconds <= 900, `${size} ${doneness} ${start} ${count}: ${seconds}`);
      assert.equal(seconds % 10, 0);
    }
});
