// Egg cooking times.
//
// Physics: Charles Williams' formula for heat conduction into a sphere,
//   t ∝ M^(2/3) · ln(0.76 · (T_egg − T_water) / (T_yolk − T_water))
// The pure formula comes out too short in practice (an egg is no sphere, the
// water cools down when the eggs go in). So every doneness is calibrated to a
// familiar kitchen value for a medium egg from the fridge; size and start
// temperature then scale that value by the formula.

export const SIZES = {
  S:  { label: 'S',  grams: 50, hint: 'unter 53 g' },
  M:  { label: 'M',  grams: 58, hint: '53–63 g' },
  L:  { label: 'L',  grams: 68, hint: '63–73 g' },
  XL: { label: 'XL', grams: 76, hint: 'über 73 g' },
};

export const DONENESS = {
  weich:      { label: 'Weich',      yolk: 62, base: 300, hint: 'Eigelb flüssig' },
  wachsweich: { label: 'Wachsweich', yolk: 67, base: 390, hint: 'Eigelb cremig' },
  hart:       { label: 'Hart',       yolk: 77, base: 570, hint: 'Eigelb fest' },
};

export const START = {
  kuehlschrank: { label: 'Kühlschrank',      temp: 7 },
  zimmer:       { label: 'Zimmertemperatur', temp: 20 },
};

export const COUNT_MIN = 1;
export const COUNT_MAX = 10;

const WATER = 100;
const REF_GRAMS = SIZES.M.grams;
const REF_START = START.kuehlschrank.temp;

function williams(grams, startTemp, yolkTemp) {
  return Math.pow(grams, 2 / 3) * Math.log(0.76 * (startTemp - WATER) / (yolkTemp - WATER));
}

// Many cold eggs cool the water noticeably. A rule of thumb, not physics.
export function countExtra(count) {
  if (count >= 8) return 60;
  if (count >= 5) return 30;
  return 0;
}

export function eggTime({ size = 'M', doneness = 'wachsweich', count = 2, start = 'kuehlschrank' } = {}) {
  const s = SIZES[size], d = DONENESS[doneness], st = START[start];
  if (!s || !d || !st) throw new Error('unknown egg option');
  const n = Math.min(COUNT_MAX, Math.max(COUNT_MIN, Math.round(count)));
  const scale = williams(s.grams, st.temp, d.yolk) / williams(REF_GRAMS, REF_START, d.yolk);
  const extra = countExtra(n);
  const seconds = Math.round((d.base * scale + extra) / 10) * 10;
  return { seconds, extra };
}
