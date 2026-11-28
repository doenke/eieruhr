// Timer engine: a run is a list of phases. Only the end time of the current
// phase is stored, so a reload or a short trip to another app does not lose
// time. Phases either roll over on their own ('auto', with a short signal) or
// wait for a tap ('confirm', with a looping alarm).

const KEY = 'eieruhr:timer';

let state = load();
const listeners = new Set();

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; }
}

function save() {
  try {
    if (state) localStorage.setItem(KEY, JSON.stringify(state));
    else localStorage.removeItem(KEY);
  } catch { /* storage may be blocked; the timer still runs in memory */ }
}

function emit(event) {
  for (const fn of listeners) fn(event, state);
}

export function onChange(fn) { listeners.add(fn); }
export function current() { return state; }

/**
 * phases: [{ label, seconds, next: 'auto' | 'confirm',
 *            doneTitle, doneText, confirmLabel }]
 */
export function start(kind, title, phases) {
  state = {
    kind, title, phases,
    index: 0,
    startedAt: Date.now(),
    endsAt: Date.now() + phases[0].seconds * 1000,
    waiting: false,
  };
  save();
  emit('start');
}

export function remaining(now = Date.now()) {
  if (!state || state.waiting) return 0;
  return Math.max(0, state.endsAt - now);
}

/** Advances finished phases. Call often; cheap when nothing happens. */
export function tick(now = Date.now()) {
  if (!state || state.waiting) return;
  while (!state.waiting && now >= state.endsAt) {
    const phase = state.phases[state.index];
    const hasNext = state.index + 1 < state.phases.length;
    if (phase.next === 'auto' && hasNext) {
      const endedAt = state.endsAt;
      state.index += 1;
      state.endsAt = endedAt + state.phases[state.index].seconds * 1000;
      // Only signal transitions that just happened, not ones missed long ago.
      save();
      emit(now - endedAt < 60_000 ? 'signal' : 'change');
    } else {
      state.waiting = true;
      state.waitingSince = state.endsAt;
      save();
      emit('alarm');
    }
  }
}

/** The user tapped the button of a waiting phase. */
export function confirm() {
  if (!state || !state.waiting) return;
  if (state.index + 1 < state.phases.length) {
    state.index += 1;
    state.waiting = false;
    state.endsAt = Date.now() + state.phases[state.index].seconds * 1000;
    save();
    emit('change');
  } else {
    state = null;
    save();
    emit('finish');
  }
}

export function adjust(deltaSeconds) {
  if (!state || state.waiting) return;
  state.endsAt = Math.max(Date.now() + 5000, state.endsAt + deltaSeconds * 1000);
  save();
  emit('change');
}

export function cancel() {
  state = null;
  save();
  emit('cancel');
}

/** Seconds of the current phase, for the progress ring. */
export function phaseTotal() {
  if (!state) return 0;
  return state.phases[state.index].seconds;
}

// --- Keeping the screen on ---------------------------------------------------

let wakeLock = null;

export async function keepAwake(on) {
  try {
    if (on && !wakeLock && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch { /* denied or unsupported – the app tells the user to keep it open */ }
}

export const canKeepAwake = 'wakeLock' in navigator;

// --- Sound and vibration -------------------------------------------------------

let audio = null;

/** Must be called from a tap, otherwise the browser keeps the audio muted. */
export function unlockAudio() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    // A silent blip fully unlocks the context on some Android versions.
    beep(440, 0, 0.01, 0.0001);
  } catch { audio = null; }
}

function beep(freq, at, duration, volume = 0.4) {
  if (!audio) return;
  const t = audio.currentTime + at;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

function vibrate(pattern) {
  // Chrome refuses vibration before the first tap (e.g. right after a reload).
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try { navigator.vibrate?.(pattern); } catch { /* ignore */ }
}

/** Short heads-up, e.g. "turn the steak". */
export function signal() {
  [0, 0.25, 0.5].forEach((at) => beep(1175, at, 0.18));
  vibrate([200, 100, 200, 100, 200]);
}

let alarmLoop = null;

export function startAlarm() {
  if (alarmLoop) return;
  const ring = () => {
    if (audio?.state === 'suspended') audio.resume();
    [0, 0.2, 0.4, 0.6].forEach((at) => beep(at % 0.4 ? 1319 : 1047, at, 0.16, 0.5));
    vibrate([500, 200, 500]);
  };
  ring();
  alarmLoop = setInterval(ring, 1500);
}

export function stopAlarm() {
  clearInterval(alarmLoop);
  alarmLoop = null;
  vibrate(0);
}

// --- Notifications (optional, only when allowed) ---------------------------------

export async function notify(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const options = { body, tag: 'eieruhr', renotify: true, icon: 'icons/icon-192.png',
                      badge: 'icons/icon-192.png', vibrate: [500, 200, 500] };
    if (reg) await reg.showNotification(title, options);
    else new Notification(title, options);
  } catch { /* ignore */ }
}
