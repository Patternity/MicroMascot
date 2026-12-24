import { MascotEngine, dissolve, dive, headingVisitor, peekaboo, pop, retreat, runner } from '../dist/index.js';

const namespace = 'http://www.w3.org/2000/svg';
function art(document, inner) {
  const root = document.createElementNS(namespace, 'svg');
  root.setAttribute('viewBox', '0 0 24 24');
  root.innerHTML = inner;
  return root;
}

const colors = { cat: '#40614b', orbiter: '#ad5738' };
// The exit being previewed; exit previews never join the random schedule.
let previewExit = null;

const mascots = {
  cat: {
    width: 22, height: 22,
    poses: {
      run: { keyframes: [{ translate: '0 0' }, { translate: '0 -1.5px' }, { translate: '0 0' }], timing: { duration: 190, iterations: Infinity } },
      wave: { selector: '.tail', keyframes: [{ rotate: '0deg' }, { rotate: '-13deg' }, { rotate: '0deg' }], timing: { duration: 390, iterations: 2 } },
    },
    render: document => art(document, '<path fill="#40614b" d="M7 9 6 3l5 4h5l4-4v8a6 6 0 0 1-4 6v3h-2v-3h-3v3H9v-4a5 5 0 0 1-2-7Z"/><path class="tail" d="M9 15C3 20 1 11 3 10" fill="none" stroke="#40614b" stroke-width="2"/><circle fill="#f3f1ea" cx="16" cy="10" r="1"/>'),
  },
  orbiter: {
    width: 24, height: 24,
    poses: {
      run: { keyframes: [{ rotate: '-5deg' }, { rotate: '5deg' }, { rotate: '-5deg' }], timing: { duration: 210, iterations: Infinity } },
      wave: { selector: '.antenna', keyframes: [{ translate: '0 0' }, { translate: '0 -2px' }, { translate: '0 0' }], timing: { duration: 260, iterations: 3 } },
    },
    render: document => art(document, '<ellipse cx="12" cy="14" rx="8" ry="5" fill="#ad5738"/><path d="M4 13h16M9 19v3m6-3v3" stroke="#333830" stroke-width="2"/><circle cx="13" cy="10" r="4" fill="#edd6a0"/><path class="antenna" d="M13 7V3h3" stroke="#333830" fill="none" stroke-width="1.5"/>'),
  },
};

const status = document.querySelector('#status');
const preference = matchMedia('(prefers-reduced-motion: reduce)');
let engine;
function create() {
  const lower = Number(document.querySelector('#lower').value) * 1000;
  const upper = Number(document.querySelector('#upper').value) * 1000;
  engine?.destroy();
  const scroll = document.querySelector('#scroll').value;
  engine = new MascotEngine({ spawnInterval: [lower, upper], pointerRadius: 12, scroll });
  const selected = document.querySelector('#mascot').value;
  engine.registerMascot(selected, mascots[selected]);
  engine.registerBehavior('run', runner());
  engine.registerBehavior('peek', peekaboo());
  engine.registerBehavior('visit', headingVisitor());
  const color = colors[selected];
  const exits = { retreat: retreat(), dissolve: dissolve({ color }), dive: dive({ color }), pop: pop({ color }) };
  for (const [id, exit] of Object.entries(exits)) {
    engine.registerExit(id, exit);
    // Preview only: walk to the middle of the rail and leave with this exit.
    engine.registerBehavior('exit-' + id, {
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
  engine.registerHabitat({ id: 'rail', element: document.querySelector('#rail'), type: 'horizontal-path',
    behaviors: ['run', ...Object.keys(exits).map(id => 'exit-' + id)] });
  engine.registerHabitat({ id: 'hideout', element: document.querySelector('#hideout'), type: 'button-hideout', behaviors: ['peek'] });
  engine.registerHabitat({ id: 'heading', element: document.querySelector('#heading'), type: 'heading', behaviors: ['visit'] });
  announce();
}
function announce(message = engine?.state.status ?? 'Stopped') {
  status.textContent = preference.matches ? 'Reduced motion is enabled. Decorative events are disabled.' : message;
}
function configure() {
  try { create(); } catch (error) { announce(error.message); }
}
document.querySelector('#start').onclick = () => { engine?.start(); announce('Scheduling'); };
document.querySelector('#stop').onclick = () => { engine?.stop(); announce('Stopped'); };
document.querySelector('#pause').onclick = () => { engine?.pause(); announce('Paused'); };
document.querySelector('#resume').onclick = () => { engine?.resume(); announce(); };
document.querySelector('#hideout').onclick = () => { document.querySelector('#control-feedback').textContent = 'Control received the click.'; };
for (const input of document.querySelectorAll('select,input')) input.addEventListener('change', configure);
for (const button of document.querySelectorAll('[data-exit]')) {
  button.onclick = async () => {
    previewExit = button.dataset.exit;
    const event = engine?.trigger({ behavior: 'exit-' + previewExit });
    previewExit = null;
    if (!event) { announce('No eligible activity. Check visibility and motion settings.'); return; }
    announce('exit: ' + button.dataset.exit);
    announce((await event.finished).status);
  };
}
for (const button of document.querySelectorAll('[data-preview]')) {
  button.onclick = async () => {
    const event = engine?.trigger({ behavior: button.dataset.preview });
    if (!event) { announce('No eligible activity. Check visibility and motion settings.'); return; }
    announce(event.selection.behavior);
    announce((await event.finished).status);
  };
}
preference.addEventListener('change', () => announce());
window.addEventListener('pagehide', () => engine?.destroy());
window.addEventListener('pageshow', event => { if (event.persisted) configure(); });
configure();
