// A 24×24 grid, five faces in sight.
// Each SVG begins life facing right.
const namespace = 'http://www.w3.org/2000/svg';

function art(document, inner) {
  const root = document.createElementNS(namespace, 'svg');
  root.setAttribute('viewBox', '0 0 24 24');
  root.innerHTML = inner;
  return root;
}

const bounce = { keyframes: [{ translate: '0 0' }, { translate: '0 -1.5px' }, { translate: '0 0' }], timing: { duration: 190, iterations: Infinity } };
const sway = { keyframes: [{ rotate: '-3deg' }, { rotate: '3deg' }, { rotate: '-3deg' }], timing: { duration: 320, iterations: Infinity } };

export const cast = [
  {
    id: 'sprout', name: 'Sprout', color: '#40614b',
    blurb: 'I left my garden just to see how long a line of type could be.',
    mascot: {
      width: 24, height: 24,
      poses: {
        run: bounce, walk: sway,
        wave: { selector: '.tail', keyframes: [{ rotate: '0deg' }, { rotate: '-14deg' }, { rotate: '0deg' }], timing: { duration: 380, iterations: 2 } },
      },
      render: document => art(document, '<path fill="#40614b" d="M7 9 6 3l5 4h5l4-4v8a6 6 0 0 1-4 6v3h-2v-3h-3v3H9v-4a5 5 0 0 1-2-7Z"/><path class="tail" style="transform-origin:9px 15px" d="M9 15C3 20 1 11 3 10" fill="none" stroke="#40614b" stroke-width="2"/><circle fill="#f4f1e8" cx="16" cy="10" r="1"/>'),
    },
  },
  {
    id: 'orbiter', name: 'Orbiter', color: '#ad5738',
    blurb: 'I passed the moon. I passed a star. I land where all the headings are.',
    mascot: {
      width: 24, height: 24,
      poses: {
        run: { keyframes: [{ rotate: '-5deg' }, { rotate: '5deg' }, { rotate: '-5deg' }], timing: { duration: 210, iterations: Infinity } },
        walk: sway,
        wave: { selector: '.antenna', keyframes: [{ translate: '0 0' }, { translate: '0 -2px' }, { translate: '0 0' }], timing: { duration: 260, iterations: 3 } },
      },
      render: document => art(document, '<ellipse cx="12" cy="14" rx="8" ry="5" fill="#ad5738"/><path d="M4 13h16M9 19v3m6-3v3" stroke="#333830" stroke-width="2"/><circle cx="13" cy="10" r="4" fill="#edd6a0"/><path class="antenna" d="M13 7V3h3" stroke="#333830" fill="none" stroke-width="1.5"/>'),
    },
  },
  {
    id: 'drop', name: 'Drop', color: '#2f7fb5',
    blurb: 'I grew two legs on my way down. Now I can rain all over town.',
    mascot: {
      width: 22, height: 22,
      poses: {
        run: bounce, walk: { keyframes: [{ scale: '1 1' }, { scale: '1.05 .95' }, { scale: '1 1' }], timing: { duration: 300, iterations: Infinity } },
        wave: { selector: '.arm', keyframes: [{ rotate: '0deg' }, { rotate: '-70deg' }, { rotate: '0deg' }], timing: { duration: 320, iterations: 2 } },
      },
      render: document => art(document, '<path d="M9.5 19.5v3h1.5M14.5 19.5v3H16" fill="none" stroke="#1f4f70" stroke-width="1.5" stroke-linecap="round"/><path class="arm" style="transform-origin:17.5px 13px" d="M17.5 13l3-2.5" stroke="#1f4f70" stroke-width="1.5" stroke-linecap="round"/><path fill="#2f7fb5" d="M12 2c-3 5-6.5 8.5-6.5 12.5a6.5 6.5 0 0 0 13 0C18.5 10.5 15 7 12 2Z"/><circle cx="10" cy="13" r="1.6" fill="#fff"/><circle cx="14.5" cy="13" r="1.6" fill="#fff"/><circle cx="10.5" cy="13.3" r=".8" fill="#14222c"/><circle cx="15" cy="13.3" r=".8" fill="#14222c"/>'),
    },
  },
  {
    id: 'bolt', name: 'Bolt', color: '#5b6670',
    blurb: 'I count the buttons, two by two. I hide behind the last. Found you!',
    mascot: {
      width: 24, height: 24,
      poses: {
        run: { keyframes: [{ translate: '0 0' }, { translate: '0 -1px' }, { translate: '0 0' }], timing: { duration: 160, iterations: Infinity } },
        walk: sway,
        wave: { selector: '.antenna', keyframes: [{ rotate: '0deg' }, { rotate: '18deg' }, { rotate: '-18deg' }, { rotate: '0deg' }], timing: { duration: 420, iterations: 2 } },
      },
      render: document => art(document, '<path class="antenna" style="transform-origin:12px 8px" d="M12 8V4" stroke="#333830" stroke-width="1.5"/><circle class="antenna" style="transform-origin:12px 8px" cx="12" cy="3.5" r="1.5" fill="#e2b93b"/><rect x="5.5" y="8" width="13" height="11" rx="2.5" fill="#5b6670"/><rect x="8" y="10.5" width="8" height="4" rx="2" fill="#e2b93b"/><path d="M9 19v3.5M15 19v3.5" stroke="#333830" stroke-width="2"/>'),
    },
  },
  {
    id: 'finch', name: 'Finch', color: '#d9822b',
    blurb: 'Two hops along the rail, then three. A flick of orange. That was me.',
    mascot: {
      width: 22, height: 22,
      poses: {
        run: { keyframes: [{ translate: '0 0' }, { translate: '0 -2.5px' }, { translate: '0 0' }], timing: { duration: 240, iterations: Infinity } },
        walk: sway,
        wave: { selector: '.wing', keyframes: [{ rotate: '0deg' }, { rotate: '-35deg' }, { rotate: '0deg' }], timing: { duration: 220, iterations: 3 } },
      },
      render: document => art(document, '<path d="M10.5 19.5v3M13.5 19.5v3" stroke="#6b3d12" stroke-width="1.3" stroke-linecap="round"/><circle cx="12" cy="13.5" r="6.5" fill="#d9822b"/><path d="M18 11.5l3.5 1.2-3.3 1.4Z" fill="#e2b93b"/><circle cx="15" cy="11.5" r="1.1" fill="#1f2421"/><path class="wing" style="transform-origin:12px 13px" d="M12 13c-3 0-5 1.5-6 4 3 .5 5-.5 6-4Z" fill="#a85d16"/>'),
    },
  },
];
