// UI: choices, instructions, running timer and alarm.
import * as Eggs from './eggs.js';
import * as Steak from './steak.js';
import * as Timer from './timer.js';

const VERSION = '__VERSION__';
const SETTINGS_KEY = 'eieruhr:settings';

const $ = (id) => document.getElementById(id);

const defaults = {
  mode: 'eier',
  egg: { size: 'M', doneness: 'wachsweich', count: 2, start: 'kuehlschrank' },
  steak: { thickness: 3, doneness: 'medium_rare', oven: 120 },
};

const settings = loadSettings();

function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
    return { mode: s.mode || defaults.mode,
             egg: { ...defaults.egg, ...s.egg },
             steak: { ...defaults.steak, ...s.steak } };
  } catch {
    return structuredClone(defaults);
  }
}

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* ignore */ }
}

// --- Formatting ------------------------------------------------------------------

function mmss(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function clockTime(ms) {
  return new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

function minutesWord(seconds) {
  return seconds < 120 ? 'Minute' : 'Minuten';
}

// --- Choice buttons --------------------------------------------------------------

function buildChoice(containerId, options, get, set) {
  const box = $(containerId).querySelector('.options');
  box.textContent = '';
  for (const [value, opt] of Object.entries(options)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.dataset.value = value;
    b.innerHTML = `<span class="label"></span>${opt.hint ? '<span class="sub"></span>' : ''}`;
    b.querySelector('.label').textContent = opt.label;
    if (opt.hint) b.querySelector('.sub').textContent = opt.hint;
    b.addEventListener('click', () => { set(value); saveSettings(); render(); });
    box.append(b);
  }
  return () => {
    for (const b of box.children) b.setAttribute('aria-checked', String(b.dataset.value === String(get())));
  };
}

function fillList(listId, items) {
  const ol = $(listId);
  ol.textContent = '';
  for (const html of items) {
    const li = document.createElement('li');
    li.innerHTML = html;
    ol.append(li);
  }
}

// --- Eggs ------------------------------------------------------------------------

const eggRefresh = [
  buildChoice('egg-size', Eggs.SIZES, () => settings.egg.size, (v) => { settings.egg.size = v; }),
  buildChoice('egg-doneness', Eggs.DONENESS, () => settings.egg.doneness, (v) => { settings.egg.doneness = v; }),
  buildChoice('egg-start', { kuehlschrank: { label: 'Kühlschrank' }, zimmer: { label: 'Vorrat' } },
    () => settings.egg.start, (v) => { settings.egg.start = v; }),
];

$('egg-minus').addEventListener('click', () => setCount(settings.egg.count - 1));
$('egg-plus').addEventListener('click', () => setCount(settings.egg.count + 1));

function setCount(n) {
  settings.egg.count = Math.min(Eggs.COUNT_MAX, Math.max(Eggs.COUNT_MIN, n));
  saveSettings();
  render();
}

function renderEggs() {
  const e = settings.egg;
  eggRefresh.forEach((f) => f());
  $('egg-count').textContent = e.count;
  $('egg-minus').disabled = e.count <= Eggs.COUNT_MIN;
  $('egg-plus').disabled = e.count >= Eggs.COUNT_MAX;

  const { seconds, extra } = Eggs.eggTime(e);
  $('egg-time').textContent = mmss(seconds);
  $('egg-time').nextElementSibling.textContent = minutesWord(seconds);
  $('egg-note').textContent = extra
    ? `Darin stecken ${extra} s extra, weil ${e.count} Eier das Wasser stärker abkühlen.`
    : 'Gilt ab dem Moment, in dem die Eier im sprudelnden Wasser liegen.';

  const eggs = e.count === 1 ? 'das Ei' : 'die Eier';
  const Eggs_ = e.count === 1 ? 'Ei' : 'Eier';
  fillList('egg-steps', [
    `Topf mit so viel Wasser füllen, dass ${eggs} gut bedeckt ${e.count === 1 ? 'ist' : 'sind'}, und zum <b>sprudelnden Kochen</b> bringen.`,
    `${Eggs_} am stumpfen Ende anpiksen – dann ${e.count === 1 ? 'platzt es' : 'platzen sie'} seltener.`,
    `Wenn es sprudelt: ${eggs} mit einem Löffel <b>vorsichtig hineinlegen</b> und <b>sofort auf Start</b> tippen.`,
    'Hitze etwas zurücknehmen, sodass es nur noch leicht sprudelt.',
    `Beim Alarm: ${eggs} rausnehmen und <b>kalt abschrecken</b>${e.doneness === 'weich' ? ' – und zwar sofort, sonst garen sie nach' : ''}.`,
  ]);
}

$('egg-go').addEventListener('click', () => {
  const e = settings.egg;
  const { seconds } = Eggs.eggTime(e);
  const d = Eggs.DONENESS[e.doneness];
  const what = `${e.count} ${e.count === 1 ? 'Ei' : 'Eier'} ${e.size}, ${d.label.toLowerCase()}`;
  startRun('eier', what, [{
    label: 'Kochen', seconds, next: 'confirm',
    doneEmoji: '🥚', doneTitle: e.count === 1 ? 'Ei raus!' : 'Eier raus!',
    doneText: e.doneness === 'weich' ? 'Sofort kalt abschrecken – sonst garen sie nach.' : 'Kalt abschrecken, dann lassen sie sich leichter pellen.',
    confirmLabel: 'Aus',
  }]);
});

// --- Steak -----------------------------------------------------------------------

const steakRefresh = [
  buildChoice('steak-thickness', Steak.THICKNESS, () => settings.steak.thickness, (v) => { settings.steak.thickness = Number(v); }),
  buildChoice('steak-doneness', Object.fromEntries(Object.entries(Steak.DONENESS)
    .map(([k, d]) => [k, { label: d.label, hint: `${d.core} °C` }])),
  () => settings.steak.doneness, (v) => { settings.steak.doneness = v; }),
  buildChoice('steak-oven', Steak.OVEN, () => settings.steak.oven, (v) => { settings.steak.oven = Number(v); }),
];

function renderSteak() {
  const s = settings.steak;
  steakRefresh.forEach((f) => f());
  const t = Steak.steakTime(s);
  const plan = $('steak-plan');
  plan.textContent = '';
  for (const [label, sec] of [['Seite 1 anbraten', t.sear], ['Seite 2 anbraten', t.sear], [`Ofen bei ${s.oven} °C`, t.oven]]) {
    const li = document.createElement('li');
    li.innerHTML = '<span></span><b></b>';
    li.firstChild.textContent = label;
    li.lastChild.textContent = mmss(sec);
    plan.append(li);
  }
  $('steak-note').textContent =
    `Ziel: ${t.core} °C im Kern (${Steak.DONENESS[s.doneness].hint}). Die Zeiten sind Richtwerte – mit einem Fleischthermometer bist du auf der sicheren Seite.`;

  fillList('steak-steps', [
    'Steak etwa <b>30 Minuten vorher</b> aus dem Kühlschrank nehmen.',
    `Ofen auf <b>${s.oven} °C Ober-/Unterhitze</b> vorheizen, ofenfeste Form oder Rost bereitstellen.`,
    'Steak trocken tupfen. Pfanne mit etwas hitzefestem Öl <b>richtig heiß</b> werden lassen.',
    'Steak einlegen und <b>sofort auf Start</b> tippen. Nicht hin- und herschieben.',
    'Beim Signal <b>wenden</b> – Seite 2 läuft von allein weiter.',
    'Beim Alarm <b>ab in den Ofen</b> und „Steak ist im Ofen“ tippen.',
    'Nach dem Ofen <b>2–3 Minuten ruhen</b> lassen, dann salzen und pfeffern.',
  ]);
}

$('steak-go').addEventListener('click', () => {
  const s = settings.steak;
  const t = Steak.steakTime(s);
  const what = `Steak ${s.thickness} cm, ${Steak.DONENESS[s.doneness].label.toLowerCase()}`;
  startRun('steak', what, [
    { label: 'Seite 1', seconds: t.sear, next: 'auto', signalText: 'Wenden!' },
    { label: 'Seite 2', seconds: t.sear, next: 'confirm',
      doneEmoji: '🔥', doneTitle: 'Ab in den Ofen!',
      doneText: `Steak in die ofenfeste Form legen, in den Ofen (${s.oven} °C) schieben und dann tippen.`,
      confirmLabel: 'Steak ist im Ofen' },
    { label: 'Ofen', seconds: t.oven, next: 'confirm',
      doneEmoji: '🥩', doneTitle: 'Steak raus!',
      doneText: `Kurz prüfen: ${t.core} °C im Kern? Dann 2–3 Minuten ruhen lassen, salzen, pfeffern.`,
      confirmLabel: 'Aus' },
  ]);
});

// --- Tabs ------------------------------------------------------------------------

for (const tab of document.querySelectorAll('.tabs button')) {
  tab.addEventListener('click', () => {
    if (Timer.current()) return;
    settings.mode = tab.dataset.mode;
    saveSettings();
    render();
  });
}

// --- Running timer ---------------------------------------------------------------

const RING = 2 * Math.PI * 54;
$('ring-bar').style.strokeDasharray = RING;

function startRun(kind, title, phases) {
  Timer.unlockAudio();
  Timer.start(kind, title, phases);
}

$('run-minus').addEventListener('click', () => Timer.adjust(-30));
$('run-plus').addEventListener('click', () => Timer.adjust(30));
$('run-cancel').addEventListener('click', () => {
  if (confirm('Timer wirklich abbrechen?')) Timer.cancel();
});
$('alarm-ok').addEventListener('click', () => {
  Timer.unlockAudio();
  Timer.confirm();
});
$('run-notify').addEventListener('click', async () => {
  try { await Notification.requestPermission(); } catch { /* ignore */ }
  render();
});

Timer.onChange((event, state) => {
  if (event === 'signal') {
    const phase = state.phases[state.index - 1];
    Timer.signal();
    toast(phase.signalText || 'Weiter!');
    if (document.hidden) Timer.notify(phase.signalText || 'Weiter!', state.title);
  } else if (event === 'alarm') {
    const phase = state.phases[state.index];
    if (document.hidden) Timer.notify(phase.doneTitle, phase.doneText);
  }
  render();
});

function renderRun(state) {
  const phase = state.phases[state.index];
  const left = Timer.remaining() / 1000;
  $('run-title').textContent = state.title;
  $('run-phase').textContent = state.phases.length > 1 ? phase.label : '';
  $('run-clock').textContent = mmss(left);
  $('run-at').textContent = state.waiting ? '' : `bis ${clockTime(state.endsAt)}`;
  const frac = state.waiting ? 0 : left / Timer.phaseTotal();
  $('ring-bar').style.strokeDashoffset = String(RING * (1 - frac));
  document.title = state.waiting ? `⏰ ${phase.doneTitle}` : `${mmss(left)} – Eieruhr`;

  const list = $('run-phases');
  list.hidden = state.phases.length < 2;
  if (!list.hidden) {
    list.textContent = '';
    state.phases.forEach((p, i) => {
      const li = document.createElement('li');
      li.className = i < state.index ? 'done' : i === state.index ? 'now' : '';
      li.innerHTML = '<span></span><b></b>';
      li.firstChild.textContent = (i < state.index ? '✓ ' : i === state.index ? '▶ ' : '') + p.label;
      li.lastChild.textContent = mmss(p.seconds);
      list.append(li);
    });
  }

  $('run-hint').textContent = Timer.canKeepAwake
    ? 'Der Bildschirm bleibt an, solange der Timer läuft. Lass die Eieruhr im Vordergrund – bei gesperrtem Handy kann der Alarm ausbleiben.'
    : 'Lass die Eieruhr offen und den Bildschirm an – bei gesperrtem Handy kann der Alarm ausbleiben.';
  $('run-notify').hidden = !('Notification' in window) || Notification.permission !== 'default';

  // Alarm overlay for phases waiting on a tap.
  const alarm = $('alarm');
  if (state.waiting) {
    $('alarm-emoji').textContent = phase.doneEmoji || '⏰';
    $('alarm-title').textContent = phase.doneTitle;
    $('alarm-text').textContent = phase.doneText || '';
    $('alarm-ok').textContent = phase.confirmLabel || 'Aus';
    if (alarm.hidden) {
      alarm.hidden = false;
      $('alarm-ok').focus();
    }
    Timer.startAlarm();
  } else {
    alarm.hidden = true;
    Timer.stopAlarm();
  }
}

let toastTimer;
function toast(text) {
  const t = $('toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
}

// --- Render ----------------------------------------------------------------------

function render() {
  const state = Timer.current();
  const mode = state ? state.kind : settings.mode;
  document.body.dataset.mode = mode;
  for (const tab of document.querySelectorAll('.tabs button')) {
    tab.setAttribute('aria-selected', String(tab.dataset.mode === mode));
    tab.disabled = !!state && tab.dataset.mode !== mode;
  }
  $('setup-eier').hidden = !!state || mode !== 'eier';
  $('setup-steak').hidden = !!state || mode !== 'steak';
  $('run').hidden = !state;

  if (state) {
    renderRun(state);
    Timer.keepAwake(true);
  } else {
    $('alarm').hidden = true;
    Timer.stopAlarm();
    Timer.keepAwake(false);
    document.title = 'Eieruhr';
    if (mode === 'eier') renderEggs(); else renderSteak();
  }
}

// Shortcut links from the manifest: ./?m=eier or ./?m=steak
const wanted = new URLSearchParams(location.search).get('m');
if (wanted === 'eier' || wanted === 'steak') settings.mode = wanted;

$('version').textContent = `Stand: ${VERSION.startsWith('__') ? 'dev' : VERSION}`;

Timer.tick();
render();

setInterval(() => {
  if (!Timer.current()) return;
  Timer.tick();
  if (Timer.current()) renderRun(Timer.current());
}, 250);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  Timer.tick();
  render(); // also re-acquires the wake lock, which the browser drops when hidden
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
