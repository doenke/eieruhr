import { test } from 'node:test';
import assert from 'node:assert/strict';
import { steakTime, THICKNESS, DONENESS, OVEN } from '../steak.js';

test('reference: 3 cm, medium rare, 120 °C', () => {
  assert.deepEqual(steakTime(), { sear: 120, oven: 600, core: 54, total: 840 });
});

test('thicker, more done and cooler oven take longer', () => {
  const t = Object.keys(THICKNESS).map((thickness) => steakTime({ thickness: Number(thickness) }).oven);
  assert.deepEqual([...t].sort((a, b) => a - b), t);
  const d = Object.keys(DONENESS).map((doneness) => steakTime({ doneness }).oven);
  assert.deepEqual([...d].sort((a, b) => a - b), d);
  const o = Object.keys(OVEN).map((oven) => steakTime({ oven: Number(oven) }).oven);
  assert.deepEqual([...o].sort((a, b) => b - a), o);
});

test('all combinations stay in a sane range and on 30 s steps', () => {
  for (const thickness of Object.keys(THICKNESS)) for (const doneness of Object.keys(DONENESS))
    for (const oven of Object.keys(OVEN)) {
      const r = steakTime({ thickness: Number(thickness), doneness, oven: Number(oven) });
      assert.ok(r.oven >= 60 && r.oven <= 60 * 60, `${thickness} ${doneness} ${oven}: ${r.oven}`);
      assert.equal(r.oven % 30, 0);
    }
});
