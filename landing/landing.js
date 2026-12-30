// One engine calls the cast to play.
// The other sleeps until you say
// hello, or ask to see us go.
import { MascotEngine, dissolve, dive, headingEdge, headingVisitor, peekaboo, pop, retreat } from '../dist/index.js';
import { cast } from './cast.js';

const CAST = { maxActiveEvents: 7, spawnInterval: [300, 1000], pointerRadius: 26 };
// In px per ms, how fast should footsteps go?
const WALK = .11;
const RUN = .3;

const colors = Object.fromEntries(cast.map(member => [member.id, member.color]));
const tint = ({ mascot }) => colors[mascot] ?? '#1e3028';
const exits = () => ({ retreat: retreat(), dissolve: dissolve({ color: tint }), dive: dive({ color: tint }), pop: pop({ color: tint }) });

// Each portrait has a card, a hue,
// a name, a verse, a wave for you.
const cards = document.querySelector('#cast-cards');
for (const member of cast) {
  const item = document.createElement('li');
  item.className = 'card';
  item.dataset.habitat = 'edge';
  item.style.background = member.background;
  const figure = member.portrait(document);
  figure.setAttribute('aria-hidden', 'true');
  const name = document.createElement('h3');
  name.textContent = member.name;
  const blurb = document.createElement('p');
  blurb.textContent = member.blurb;
  const hello = document.createElement('button');
  hello.type = 'button';
  hello.className = 'button small';
  hello.dataset.hello = member.id;
  hello.textContent = 'Say hi';
  hello.setAttribute('aria-label', `Say hi to ${member.name}`);
  item.dataset.card = member.id;
  item.append(figure, name, blurb, hello);
  cards.append(item);
}

// Over the rail, leave room to leap.
// Along the edge, a strip one mascot deep.
// Rise from its floor and seem to peek
// from behind the card, one whisker, then one cheek.
const rail = (anchor, size) => {
  const height = Math.round(size.height * 1.8);
  return { left: anchor.left, top: anchor.top - height, width: anchor.width, height: height + 1 };
};
const edge = (anchor, size) => {
  const inset = Math.min(24, anchor.width * .1);
  return { left: anchor.left + inset, top: anchor.top - size.height, width: anchor.width - inset * 2, height: size.height };
};
// Where the previous line would meet our feet,
// shorten the ledge or skip the beat.
const clearHeading = element => (anchor, size) => {
  const area = headingEdge(anchor, size);
  const before = element.previousElementSibling;
  if (!area || !before) return area;
  const range = document.createRange();
  range.selectNodeContents(before);
  const text = range.getBoundingClientRect();
  if (!text.width || text.bottom <= area.top) return area;
  const left = Math.max(area.left, text.right + 16);
  const width = area.left + area.width - left;
  return width >= size.width * 4 ? { ...area, left, width } : undefined;
};

// A dash, a stroll, a hop, a peek.
// Which side shall see the first small beak?
const side = () => Math.random() < .5 ? 'right' : 'left';
const ends = (area, size, facing) => facing === 'right' ? [-size.width, area.width] : [area.width, -size.width];

function dash() {
  return {
    habitats: ['horizontal-path'],
    async run({ area, size, move, pose }) {
      const y = area.height - size.height;
      const facing = side();
      const [from, to] = ends(area, size, facing);
      pose('run');
      await move([{ x: from, y }, { x: to, y }], { duration: Math.abs(to - from) / RUN, facing });
    },
  };
}

function stroll({ exitChance = .45 } = {}) {
  return {
    habitats: ['horizontal-path'],
    async run({ area, size, move, pose, wait, exit }) {
      const y = area.height - size.height;
      const facing = side();
      const [from, to] = ends(area, size, facing);
      const stop = Math.round(area.width * (.25 + Math.random() * .5));
      pose('walk');
      await move([{ x: from, y }, { x: stop, y }], { duration: Math.abs(stop - from) / WALK, facing });
      pose('wave');
      await wait(700);
      if (Math.random() < exitChance) {
        await exit();
        return;
      }
      pose('walk');
      await move([{ x: stop, y }, { x: to, y }], { duration: Math.abs(to - stop) / WALK, facing });
    },
  };
}

function hop() {
  return {
    habitats: ['horizontal-path'],
    async run({ area, size, move, pose }) {
      const floor = area.height - size.height;
      const peak = Math.max(0, floor - size.height * .9);
      const facing = side();
      const [from, to] = ends(area, size, facing);
      const hops = Math.max(2, Math.round(Math.abs(to - from) / (size.width * 1.7)));
      const points = [];
      for (let i = 0; i <= hops * 6; i++) {
        const t = i / (hops * 6);
        points.push({ x: from + (to - from) * t, y: floor - (floor - peak) * Math.abs(Math.sin(Math.PI * hops * t)) });
      }
      pose('run');
      await move(points, { duration: Math.abs(to - from) / (RUN * .8), facing });
    },
  };
}

function peekOver({ hold = 900 } = {}) {
  return {
    habitats: ['edge'],
    async run({ area, size, move, pose, wait }) {
      const facing = side();
      const x = Math.round(Math.random() * (area.width - size.width));
      const shown = Math.round(area.height - size.height * .8);
      const glance = Math.min(area.width - size.width, Math.max(0, x + (facing === 'right' ? 1 : -1) * size.width));
      await move([{ x, y: area.height }, { x, y: shown }], { duration: 380, easing: 'ease-out', facing });
      pose('wave');
      await wait(hold);
      pose('walk');
      await move([{ x, y: shown }, { x: glance, y: shown }], { duration: 480, easing: 'ease-in-out', facing });
      await wait(250);
      await move([{ x: glance, y: shown }, { x: glance, y: area.height }], { duration: 320, easing: 'ease-in', facing });
    },
  };
}

function showcase(name) {
  return {
    habitats: ['horizontal-path'],
    async run({ area, size, move, pose, wait, exit }) {
      const y = area.height - size.height;
      const stop = Math.round((area.width - size.width) / 2);
      pose('walk');
      await move([{ x: -size.width, y }, { x: stop, y }], { duration: (stop + size.width) / WALK, facing: 'right' });
      pose('wave');
      await wait(500);
      await exit(name);
    },
  };
}

const all = selector => [...document.querySelectorAll(selector)];

function createCast(scroll) {
  const engine = new MascotEngine({ ...CAST, scroll });
  for (const member of cast) engine.registerMascot(member.id, member.mascot);
  for (const [id, exit] of Object.entries(exits())) engine.registerExit(id, exit);
  engine.registerBehavior('dash', dash());
  engine.registerBehavior('stroll', { ...stroll(), weight: 2 });
  engine.registerBehavior('hop', hop());
  engine.registerBehavior('peek-over', { ...peekOver(), weight: 2 });
  engine.registerBehavior('peekaboo', peekaboo());
  engine.registerBehavior('visit', { ...headingVisitor(), weight: 2 });
  all('[data-habitat="rail"]').forEach((element, index) => engine.registerHabitat({
    id: `rail-${index}`, element, type: 'horizontal-path', geometry: rail, behaviors: ['dash', 'stroll', 'hop'],
  }));
  all('[data-habitat="edge"]').forEach((element, index) => engine.registerHabitat({
    id: `edge-${index}`, element, type: 'edge', geometry: edge, behaviors: ['peek-over'],
  }));
  all('[data-habitat="hideout"]').forEach((element, index) => engine.registerHabitat({
    id: `hideout-${index}`, element, type: 'button-hideout', behaviors: ['peekaboo'],
  }));
  all('[data-habitat="heading"]').forEach((element, index) => engine.registerHabitat({
    id: `heading-${index}`, element, type: 'heading', geometry: clearHeading(element), behaviors: ['visit'],
  }));
  return engine;
}

function createShowcase(scroll) {
  const engine = new MascotEngine({ scroll, maxActiveEvents: 4, pointerRadius: 0 });
  for (const member of cast) engine.registerMascot(member.id, member.mascot);
  for (const [id, exit] of Object.entries(exits())) engine.registerExit(id, exit);
  for (const element of all('[data-exit]')) {
    const name = element.dataset.exit;
    engine.registerBehavior(`show-${name}`, showcase(name));
    engine.registerHabitat({ id: `exit-${name}`, element, type: 'horizontal-path', geometry: rail, behaviors: [`show-${name}`] });
  }
  engine.registerBehavior('greet', peekOver({ hold: 1200 }));
  for (const element of all('[data-card]')) {
    // The button in the card keeps focus when you say hello.
    // Allow the guest to greet you without making focus go.
    engine.registerHabitat({ id: `card-${element.dataset.card}`, element, type: 'edge', geometry: edge, behaviors: ['greet'], avoidFocus: false });
  }
  return engine;
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const pauseButton = document.querySelector('#pause');
const count = document.querySelector('#count');
const scrollModes = document.querySelector('.segmented');
let paused = false;
let ambient;
let exhibit;

function build() {
  const mode = scrollModes.querySelector('input:checked').value;
  ambient?.destroy();
  exhibit?.destroy();
  ambient = createCast(mode);
  exhibit = createShowcase(mode);
  if (!paused) ambient.start();
}

function setPaused(value) {
  paused = value;
  pauseButton.setAttribute('aria-pressed', String(paused));
  pauseButton.textContent = paused ? 'Wake the Ebiks' : 'Pause the Ebiks';
  if (paused) ambient.stop();
  else ambient.start();
}

pauseButton.addEventListener('click', () => setPaused(!paused));

scrollModes.addEventListener('change', build);

for (const button of all('[data-play]')) {
  button.addEventListener('click', () => {
    const name = button.dataset.play;
    const member = cast[Math.floor(Math.random() * cast.length)].id;
    exhibit.trigger({ habitat: `exit-${name}`, behavior: `show-${name}`, mascot: member });
  });
}

const helloStatus = document.querySelector('#hello-status');
for (const button of all('[data-hello]')) {
  button.addEventListener('click', () => {
    const { id, name } = cast.find(member => member.id === button.dataset.hello);
    const visit = exhibit.trigger({ habitat: `card-${id}`, behavior: 'greet', mascot: id });
    if (visit) helloStatus.textContent = `${name} says hi from way up high!`;
    else if (reduced.matches) helloStatus.textContent = `Reduced motion is on today. ${name} sends a written wave your way.`;
  });
}

// The verse below can stay on screen.
// Copy takes the code, crisp and clean.
const copyStatus = document.querySelector('#copy-status');
for (const button of all('.copy')) {
  button.addEventListener('click', async () => {
    const code = button.parentElement.querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = 'Copied';
      copyStatus.textContent = 'Copied to the clipboard.';
      setTimeout(() => { button.textContent = 'Copy'; copyStatus.textContent = ''; }, 1600);
    } catch {
      // No clipboard here? Then all is not lost:
      // select it for you, at one keystroke’s cost.
      getSelection().selectAllChildren(code);
      copyStatus.textContent = 'The code is selected. Press Ctrl+C or Command+C.';
    }
  });
}

function showCalm() {
  document.querySelector('#calm').hidden = !reduced.matches;
}
reduced.addEventListener('change', showCalm);
showCalm();

// When numbers match, leave well alone.
// Spare the DOM a change to what’s already shown.
setInterval(() => {
  const value = String(ambient.state.active.length + exhibit.state.active.length);
  if (count.textContent !== value) count.textContent = value;
}, 250);

build();
window.addEventListener('pagehide', event => {
  if (event.persisted) return;
  ambient.destroy();
  exhibit.destroy();
});
window.addEventListener('pageshow', event => { if (event.persisted) build(); });
