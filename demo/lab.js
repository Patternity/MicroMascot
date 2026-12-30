import { MascotEngine, dissolve, dive, headingVisitor, peekaboo, pop, retreat, runner } from '../dist/index.js';
import { cast } from '../landing/cast.js';

// One list of faces serves both the shows.
// Add one there, and the menu here grows.
const picker = document.querySelector('#mascot');
picker.append(...cast.map(({ id, name }) => new Option(name, id)));
// A preview waits for you to choose.
// The random draw has other cues.
let previewExit = null;

const status = document.querySelector('#status');
const previewStatus = document.querySelector('#preview-status');
const configError = document.querySelector('#config-error');
const lower = document.querySelector('#lower');
const upper = document.querySelector('#upper');
const start = document.querySelector('#start');
const pause = document.querySelector('#pause');
const resume = document.querySelector('#resume');
const stop = document.querySelector('#stop');
const previews = document.querySelectorAll('[data-preview], [data-exit]');
const preference = matchMedia('(prefers-reduced-motion: reduce)');
let engine;
let preview;
let pausedWhileRunning = false;

function create() {
  const scroll = document.querySelector('#scroll').value;
  const attribution = Boolean(document.querySelector('#attribution').value);
  const next = new MascotEngine({ attribution, spawnInterval: [lower.valueAsNumber * 1000, upper.valueAsNumber * 1000], pointerRadius: 12, scroll });
  const { id: selected, mascot, color } = cast.find(({ id }) => id === picker.value);
  next.registerMascot(selected, mascot);
  next.registerBehavior('run', runner());
  next.registerBehavior('peek', peekaboo());
  next.registerBehavior('visit', headingVisitor());
  const exits = { retreat: retreat(), dissolve: dissolve({ color }), dive: dive({ color }), pop: pop({ color }) };
  for (const [id, exit] of Object.entries(exits)) {
    next.registerExit(id, exit);
    // Halfway down the rail, in view,
    // take the exit named by you.
    next.registerBehavior('exit-' + id, {
      habitats: ['horizontal-path'],
      eligible: () => previewExit === id,
      async run({ area, size, move, pose, exit }) {
        const y = area.height - size.height;
        pose('run');
        await move([{ x: -size.width, y }, { x: area.width / 2, y }], { duration: 900, easing: 'ease-out', facing: 'right' });
        await exit(id);
      },
    });
  }
  next.registerHabitat({ id: 'rail', element: document.querySelector('#rail'), type: 'horizontal-path',
    behaviors: ['run', ...Object.keys(exits).map(id => 'exit-' + id)] });
  next.registerHabitat({ id: 'hideout', element: document.querySelector('#hideout'), type: 'button-hideout', behaviors: ['peek'] });
  next.registerHabitat({ id: 'heading', element: document.querySelector('#heading'), type: 'heading', behaviors: ['visit'] });
  return next;
}

const messages = {
  stopped: 'Stopped. The clock is still. Play at will.',
  running: 'Running. One clock to cue the crew.',
  paused: 'Paused. The Ebiks rest. Press Resume for the next guest.',
};

function refresh() {
  const state = engine?.state.status;
  const blocked = !engine || preference.matches || !!configError.textContent;
  const message = preference.matches ? 'Reduced motion is on. The stage is still.' : messages[state] ?? '';
  if (status.textContent !== message) status.textContent = message;
  start.disabled = blocked || state !== 'stopped';
  resume.disabled = blocked || state !== 'paused';
  pause.disabled = !engine || state === 'paused' || (state === 'stopped' && !preview);
  stop.disabled = !engine || (state === 'stopped' && !preview);
  for (const button of previews) button.disabled = blocked || state === 'paused' || !!preview;
}

function configure() {
  const invalid = !lower.validity.valid || !upper.validity.valid;
  const reversed = !invalid && lower.valueAsNumber > upper.valueAsNumber;
  for (const delay of [lower, upper]) {
    delay.setAttribute('aria-invalid', String(reversed || !delay.validity.valid));
  }
  if (invalid || reversed) {
    configError.textContent = invalid
      ? 'Use delays from 1 to 2,147,483.647 seconds.'
      : 'Lower delay must be less than or equal to upper delay.';
    refresh();
    return;
  }
  try {
    const next = create();
    const previous = engine?.state.status;
    if (previous === 'running' || (previous === 'paused' && pausedWhileRunning)) next.start();
    if (previous === 'paused') next.pause();
    engine?.destroy();
    engine = next;
    preview = undefined;
    previewStatus.textContent = '';
    configError.textContent = '';
  } catch (error) {
    configError.textContent = error.message;
  }
  refresh();
}

start.onclick = () => { engine.start(); refresh(); };
stop.onclick = () => { engine.stop(); refresh(); };
pause.onclick = () => {
  pausedWhileRunning = engine.state.status === 'running';
  engine.pause();
  refresh();
};
resume.onclick = () => { engine.resume(); refresh(); };
document.querySelector('#hideout').onclick = () => { document.querySelector('#control-feedback').textContent = 'Control received the click. No paws could block that trick.'; };
for (const input of document.querySelectorAll('select,input')) input.addEventListener('change', configure);

for (const button of previews) {
  button.onclick = async () => {
    previewExit = button.dataset.exit ?? null;
    const event = engine.trigger({ behavior: button.dataset.preview ?? 'exit-' + previewExit });
    previewExit = null;
    if (!event) {
      previewStatus.textContent = 'Bring the stage in view. Let the last guest finish, too.';
      return;
    }
    preview = event;
    previewStatus.textContent = button.textContent;
    refresh();
    const outcome = await event.finished;
    if (preview !== event) return;
    preview = undefined;
    previewStatus.textContent = button.textContent + ' · ' + outcome.status;
    refresh();
  };
}
preference.addEventListener('change', refresh);
window.addEventListener('pagehide', () => engine?.destroy());
window.addEventListener('pageshow', event => { if (event.persisted) configure(); });
configure();
