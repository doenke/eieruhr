// Steak: sear both sides in the pan, then finish in the oven.
//
// Oven time is anchored to a reference (3 cm, medium rare, 120 °C = 10 min).
// Thickness enters with exponent 1.7 (heat conduction goes with d², damped a
// little because the seared crust already carries heat inwards). Doneness and
// oven temperature enter Newton-style as ln((T_oven − T_start) / (T_oven − T_core)).
// These are guide values; a meat thermometer beats any formula.

export const THICKNESS = {
  2: { label: '2 cm', sear: 90 },
  3: { label: '3 cm', sear: 120 },
  4: { label: '4 cm', sear: 120 },
  5: { label: '5 cm', sear: 150 },
};

export const DONENESS = {
  rare:        { label: 'Blutig',      core: 50, hint: 'innen rot' },
  medium_rare: { label: 'Medium rare', core: 54, hint: 'innen rosa-rot' },
  medium:      { label: 'Medium',      core: 57, hint: 'innen rosa' },
  medium_well: { label: 'Medium well', core: 62, hint: 'leicht rosa' },
  well:        { label: 'Durch',       core: 68, hint: 'durchgegart' },
};

export const OVEN = {
  100: { label: '100 °C' },
  120: { label: '120 °C' },
  140: { label: '140 °C' },
};

const START_TEMP = 20; // steak taken out of the fridge 30 min before
const REF = { thickness: 3, core: 54, oven: 120, seconds: 600 };

function heat(oven, core) {
  return Math.log((oven - START_TEMP) / (oven - core));
}

export function steakTime({ thickness = 3, doneness = 'medium_rare', oven = 120 } = {}) {
  const t = THICKNESS[thickness], d = DONENESS[doneness];
  if (!t || !d || !OVEN[oven]) throw new Error('unknown steak option');
  const raw = REF.seconds
    * Math.pow(thickness / REF.thickness, 1.7)
    * heat(oven, d.core) / heat(REF.oven, REF.core);
  const ovenSeconds = Math.max(60, Math.round(raw / 30) * 30);
  return { sear: t.sear, oven: ovenSeconds, core: d.core, total: 2 * t.sear + ovenSeconds };
}
