// Two sizes from one hand, one art.
// The portrait shows each finer part.
// At forty pixels, lines grow bold.
// The cat gets legs. The rest just hold.
const namespace = 'http://www.w3.org/2000/svg';
const INK = '#1e3028';

// Bold lines spread wider than fine ones do.
// `pad` leaves the sides and top some room, too.
function svg(document, width, height, inner, pad = 0) {
  const root = document.createElementNS(namespace, 'svg');
  root.setAttribute('viewBox', `${-pad} ${-pad} ${width + pad * 2} ${height + pad}`);
  root.innerHTML = `<g fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
  return root;
}

const EARS = 'M18.1 136.9C8.6 117.9 8.6 93.5 18.1 63.6L16 15.7C16 3.5 21.1 0.5 31.3 6.6L66 33.1C86.3 29 105.7 29 124 33.1L159.7 5.5C170.5 -1.2 176 1.8 176 14.7L173.9 59.5C184.1 93.5 183.8 119.3 172.9 136.9';
const JAW = EARS + 'H18.1Z';
const CHIN = EARS + 'C150 147 41 147 18.1 136.9Z';

const catHead = (line, small) => `<g stroke-width="${line}">
  <path d="${small ? CHIN : JAW}" fill="#56b580"/>
  <path d="M30.3 44.3L29.3 23.9L47.6 38.1M143.4 38.1L162.7 23.9L161.7 45.3" fill="#ffb5a2" stroke="none"/>
  <ellipse cx="64.9" cy="79.9" rx="22.4" ry="26.5" fill="#fffdf3"/>
  <ellipse cx="70" cy="85" rx="11.2" ry="15.3" fill="#172b23" stroke="none"/>
  <circle cx="73.1" cy="79.9" r="4.1" fill="#fff" stroke="none"/>
  <path d="M106.7 88.1C117.6 75.2 129.1 74.8 141.3 87" stroke-width="${small ? 11 : 7.1}"/>
  ${small ? '' : '<path d="M24.2 92.1L1.8 87M25.2 102.3L4.8 106.4M166.8 92.1L190.2 87M166.8 102.3L187.2 106.4" stroke-width="3.6"/>'}
  <path d="M85.3 107.4C88.7 113.5 92.4 113.2 96.5 106.4C100.6 113.2 104.7 113.5 108.7 107.4" stroke-width="${small ? 8 : 4.1}"/>
  <path d="M36.4 107.4H48.6M143.4 107.4H155.6" stroke="#ffad99" stroke-width="8.1"/>
</g>`;

const cat = document => svg(document, 48, 45, `
  <g class="tail" style="transform-origin:12px 33px"><path d="M12 33C4 34 2 25 7 21" stroke-width="6.4"/><path d="M12 33C4 34 2 25 7 21" stroke="#56b580" stroke-width="3"/></g>
  <path d="M14.5 37v4.5M20.5 37v4.5M29 37v4.5M35 37v4.5" stroke-width="6.4"/><path d="M14.5 37v4.5M20.5 37v4.5M29 37v4.5M35 37v4.5" stroke="#56b580" stroke-width="3"/>
  <path d="M10 31c0-5 4-9 9-9h11c5 0 9 4 9 9v1c0 4-3 7-7 7H17c-4 0-7-3-7-7Z" fill="#56b580" stroke-width="1.8"/>
  <g transform="translate(14.6 2) scale(.17)">${catHead(10.5, true)}</g>`);

const pilot = line => `<g stroke-width="${line}">
  <path d="M26.5 100C83.5 149.1 130.4 140.8 167.2 75.2" fill="#8066ce"/>
  <path d="M101.4 113.5C153 104.4 192.5 83.3 189.5 66.5C186.5 49.6 142.2 43.3 90.6 52.4C39 61.5 -0.5 82.6 2.5 99.4C5.5 116.3 49.8 122.6 101.4 113.5Z" fill="#b89afa"/>
  <path d="M37.6 87.5C20.2 -11.5 134.9 -31.8 152.4 67.3C116 84.5 77.7 91.3 37.6 87.5Z" fill="#b8eeff"/>
  <path d="M50.8 43.2C52.6 35.3 57.2 28.7 64.5 23.6" stroke="#fff" stroke-width="8.5"/>
  <g class="pilot">
    <path d="M89 43.2L86 26.5"/>
    <circle cx="85.4" cy="22.8" r="6.6" fill="#ff916f"/>
    <path d="M59.6 87.5C51.8 57.7 61.1 40.4 87.7 35.8C114.2 31.1 128.9 44.1 131.8 74.7C108.6 83.9 84.5 88.2 59.6 87.5Z" fill="#8fdf97"/>
    <path d="M73.8 60.1L74.8 65.7M109 53.9L110 59.5M86.7 68.4C91.8 71.9 96.1 71.2 99.7 66.1" stroke-width="${line * 1.4}"/>
  </g>
  <g fill="#ffe567" stroke-width="${line * .8}"><circle cx="29.1" cy="98.6" r="7.5"/><circle cx="63.4" cy="104" r="7.5"/><circle cx="99.3" cy="101.5" r="7.5"/><circle cx="133.8" cy="91.6" r="7.5"/><circle cx="164.2" cy="74.7" r="7.5"/></g>
</g>`;

const beetle = line => `<g stroke-width="${line}">
  <path d="M42.4 89.9L6.2 75.4M37.2 115.7L3.1 126M63 138.4L47.5 163.2M145.6 89.9L181.8 75.4M150.8 115.7L184.9 126M125 138.4L140.5 163.2"/>
  <g class="feelers" style="transform-origin:94px 60px"><path d="M76.4 45.5L55.8 10.3M111.6 45.5L132.2 10.3"/><g fill="${INK}"><circle cx="55.8" cy="9.3" r="6.2"/><circle cx="132.2" cy="9.3" r="6.2"/></g></g>
  <ellipse cx="94" cy="101.2" rx="68.2" ry="62" fill="#ff635d"/>
  <path d="M94 80.6V162.2"/>
  <g fill="${INK}" stroke-width="6.2"><circle cx="54.7" cy="99.2" r="9.3"/><circle cx="133.3" cy="99.2" r="9.3"/><circle cx="68.2" cy="134.3" r="8.3"/><circle cx="119.8" cy="134.3" r="8.3"/><path d="M113.6 23.8H74.4C57.3 23.8 43.4 37.6 43.4 54.7V55.8C43.4 72.9 57.3 86.8 74.4 86.8H113.6C130.7 86.8 144.6 72.9 144.6 55.8V54.7C144.6 37.6 130.7 23.8 113.6 23.8Z"/></g>
  <g fill="#fff" stroke="none"><circle cx="72.3" cy="51.6" r="13.4"/><circle cx="115.7" cy="51.6" r="13.4"/></g>
  <g fill="${INK}" stroke-width="6.2"><circle cx="75.4" cy="52.7" r="4.1"/><circle cx="118.8" cy="52.7" r="4.1"/></g>
  <path d="M85.7 67.1C91.2 73.3 96.8 73.3 102.3 67.1" stroke="#fff" stroke-width="${line * .7}"/>
</g>`;

const robot = (line, small) => `<g stroke-width="${line}">
  <path d="M96.9 43.2V16.3M63.3 142.1L55.7 155.5M129.6 142.1L137.3 155.5" stroke-width="${small ? 12 : 9.6}"/>
  <circle cx="96.9" cy="12.5" r="10.6" fill="#ff9070"/>
  <path d="M124.8 100.8H69.1C58.5 100.8 49.9 109.4 49.9 120V133.4C49.9 144 58.5 152.6 69.1 152.6H124.8C135.4 152.6 144 144 144 133.4V120C144 109.4 135.4 100.8 124.8 100.8Z" fill="#a799f1"/>
  ${small ? '' : '<path d="M83.5 133.4L74.9 139.2L83.5 144M110.4 133.4L119 139.2L110.4 144M100.8 131.5L93.1 145.9"/>'}
  <path d="M164.1 64.3H29.8C23.4 64.3 18.2 69.5 18.2 75.8V95C18.2 101.4 23.4 106.5 29.8 106.5H164.1C170.5 106.5 175.6 101.4 175.6 95V75.8C175.6 69.5 170.5 64.3 164.1 64.3Z" fill="#9081dc"/>
  <path d="M134.4 38.4H59.5C44.1 38.4 31.7 50.9 31.7 66.2V98.9C31.7 114.2 44.1 126.7 59.5 126.7H134.4C149.7 126.7 162.2 114.2 162.2 98.9V66.2C162.2 50.9 149.7 38.4 134.4 38.4Z" fill="#c4b9ff"/>
  <path d="M128.6 51.8H65.3C53.6 51.8 44.2 61.3 44.2 72.9V92.1C44.2 103.8 53.6 113.3 65.3 113.3H128.6C140.3 113.3 149.7 103.8 149.7 92.1V72.9C149.7 61.3 140.3 51.8 128.6 51.8Z" fill="#20342c"/>
  <path d="M70.1 73.9V86.4M123.8 73.9V86.4" stroke="#a3f2cd" stroke-width="${small ? 13 : 10.6}"/>
  <path d="M88.3 88.3C94.1 95.3 99.8 95.3 105.6 88.3" stroke="#a3f2cd" stroke-width="${small ? 6 : 3.8}"/>
  <path d="M50.9 123.8C27.8 130.2 15 123.8 12.5 104.6" stroke-width="11.5"/><circle cx="13.4" cy="100.8" r="11.5" fill="#c4b9ff"/>
  <g class="arm" style="transform-origin:145px 126px"><path d="M144.9 125.7C164.1 128.9 175 122.5 177.6 106.5" stroke-width="11.5"/><circle cx="177.6" cy="101.7" r="11.5" fill="#c4b9ff"/></g>
</g>`;

const bird = line => `<g stroke-width="${line}">
  <path d="M85.2 126.3V154.2H71.2M120.1 126.3V154.2H106.2M92.2 27.1C83.8 7.5 75 1.9 65.7 10.3M95 27.1C95.9 8.5 101.5 0.5 111.8 3.3"/>
  <path d="M43.3 76L2.8 67.6L36.3 102.5H5.6C17.7 124.9 45.2 136 88 136L43.3 76Z" fill="#ffb338"/>
  <path d="M39.1 78.8C39.1 -9.2 164.8 7.5 164.8 80.2C169.5 119.3 149.9 138.8 106.2 138.8C59.6 139.8 37.3 119.7 39.1 78.8Z" fill="#ffcd47"/>
  <path d="M148.1 70.4L188.6 83L148.1 94.1V70.4Z" fill="#ff8862"/>
  <circle cx="124.3" cy="66.2" r="9.8" fill="${INK}" stroke-width="5.6"/>
  <circle cx="127.1" cy="63.4" r="3.4" fill="#fff" stroke="none"/>
  <path class="wing" style="transform-origin:86px 98px" d="M88 91.3C63.8 73.7 44.2 75.5 29.3 96.9C41.4 117.4 59.6 121.1 83.8 108.1" fill="#ff9e39"/>
  <path d="M117.3 94.1H127.1" stroke="#fc8461" stroke-width="11.2"/>
</g>`;

const bounce = { keyframes: [{ translate: '0 0' }, { translate: '0 -2.5px' }, { translate: '0 0' }], timing: { duration: 210, iterations: Infinity } };
const sway = { keyframes: [{ rotate: '-3deg' }, { rotate: '3deg' }, { rotate: '-3deg' }], timing: { duration: 360, iterations: Infinity } };
const tilt = (selector, degrees, duration, iterations = 2) => ({
  selector, keyframes: [{ rotate: '0deg' }, { rotate: `${degrees}deg` }, { rotate: '0deg' }], timing: { duration, iterations },
});

// `color` tints the exits. `mascot` struts, faces right.
// `portrait` keeps to its card, still and polite.
export const cast = [
  {
    id: 'sprout', name: 'Sprout', color: '#56b580', background: '#fff1b9',
    blurb: 'I left my garden just to see how long a line of type could be.',
    portrait: document => svg(document, 192, 139, catHead(4.1, false)),
    mascot: { width: 44, height: 41, poses: { run: bounce, walk: sway, wave: tilt('.tail', 22, 380) }, render: cat },
  },
  {
    id: 'orbiter', name: 'Orbiter', color: '#9f7cf0', background: '#e2dafa',
    blurb: 'I passed the moon. I passed a star. I land where all the headings are.',
    portrait: document => svg(document, 192, 134, pilot(4.7)),
    mascot: {
      width: 48, height: 34,
      poses: {
        run: { keyframes: [{ rotate: '-5deg' }, { rotate: '5deg' }, { rotate: '-5deg' }], timing: { duration: 260, iterations: Infinity } },
        walk: sway,
        wave: { selector: '.pilot', keyframes: [{ translate: '0 0' }, { translate: '0 -7px' }, { translate: '0 0' }], timing: { duration: 300, iterations: 3 } },
      },
      render: document => svg(document, 192, 134, pilot(7), 3),
    },
  },
  {
    id: 'bug', name: 'Bug', color: '#ff635d', background: '#cdeafb',
    blurb: 'A tiny bug inside your code. I wave hello on every load.',
    portrait: document => svg(document, 188, 167, beetle(6.2)),
    mascot: { width: 42, height: 37, poses: { run: bounce, walk: sway, wave: tilt('.feelers', 14, 300, 3) }, render: document => svg(document, 188, 167, beetle(8), 3) },
  },
  {
    id: 'bolt', name: 'Bolt', color: '#9081dc', background: '#fcdad0',
    blurb: 'I count the buttons, two by two. I hide behind the last. Found you!',
    portrait: document => svg(document, 191, 161, robot(3.8, false)),
    mascot: { width: 46, height: 39, poses: { run: bounce, walk: sway, wave: tilt('.arm', -38, 300, 3) }, render: document => svg(document, 191, 161, robot(7, true), 3) },
  },
  {
    id: 'finch', name: 'Finch', color: '#ffb338', background: '#ffdfa4',
    blurb: 'Two hops along the rail, then three. A flick of orange. That was me.',
    portrait: document => svg(document, 192, 157, bird(5.6)),
    mascot: { width: 42, height: 34, poses: { run: bounce, walk: sway, wave: tilt('.wing', 32, 220, 3) }, render: document => svg(document, 192, 157, bird(8), 3) },
  },
];
