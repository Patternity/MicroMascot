<!-- site-name: Ebiks -->
<!-- site-description: Ebiks are tiny interactive characters that live on web pages: they stroll, hop and peek around buttons without getting in the way. Powered by MicroMascot Engine. -->

# Ebiks

**Tiny companions for your digital day.**

![Ebiks. Tiny companions for your digital day.](brand/og.png)

Ebiks are little interactive characters that live on web pages. They stroll
along dividers, hop onto headings and peek out from behind buttons. An
**Ebik** is one character, **Ebiks** are many, and MicroMascot Engine is the
open-source runtime behind them.

- [Meet the Ebiks](https://patternity.dev/MicroMascot/) and try the
  [lab](https://patternity.dev/MicroMascot/demo/)
- [Add an Ebik to your website](#install)
- [MicroMascot Engine documentation](#micromascot-engine)
- npm: [`@patternity/micromascot`](https://www.npmjs.com/package/@patternity/micromascot)

Ebiks is the product name. The engine, its npm package, its API and this
repository keep the MicroMascot name, so existing integrations need no
changes. In the API an Ebik is a *mascot*: you add one with `registerMascot`.

# MicroMascot Engine

A lightweight engine for living web interfaces. It schedules occasional
SVG visitors in decorative habitats explicitly registered by the application.

## Install

```bash
npm install @patternity/micromascot
```

```ts
import { MascotEngine, runner } from '@patternity/micromascot';

const engine = new MascotEngine({ spawnInterval: [30000, 180000], pointerRadius: 24 });
engine.registerMascot('dot', {
  width: 14, height: 14,
  render(document) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 14 14');
    const dot = document.createElementNS(svg.namespaceURI, 'circle');
    dot.setAttribute('cx', '7');
    dot.setAttribute('cy', '7');
    dot.setAttribute('r', '5');
    svg.append(dot);
    return svg;
  },
});
engine.registerBehavior('run', runner());
const rail = document.querySelector('#decorative-rail');
if (rail) {
  engine.registerHabitat({ id: 'rail', element: rail, type: 'horizontal-path', behaviors: ['run'] });
  engine.start();
}
// Call engine.destroy() when the mounting surface is disposed.
```

## API and lifecycle

- Register/unregister mascot, behavior and habitat by stable ID. A duplicate
  registration throws. Removing a registration cancels affected events.
- `start()` arms one randomized timeout without immediately appearing.
  `pause()` cancels current activity and suspends the timer. `resume()`
  restores a previously running scheduler. `stop()` stops scheduling and
  cancels activity. `destroy()` additionally clears registries permanently.
- `trigger({ habitat?, mascot?, behavior? })` schedules no additional
  event and can run a single preview activity while stopped. It returns an
  event handle with `selection`, `cancel()` and `finished` or returns
  undefined if no event is eligible. `cancelAll()` and `state` expose
  cancellation and observable lifecycle state.
- Default interval is 30–180 seconds, with one active event. Inject
  `random` for deterministic selection. Weighted selection is among
  eligible triples. When possible, the previous habitat and behavior are
  avoided. Active habitats are exclusive to one event at a time.
- `horizontal-path`, `button-hideout`, `heading` and `decorative-region`
  have built-in resolvers. Custom habitat types supply `geometry(anchor, size)`.
  Return viewport bounds or undefined. Bounds outside the visible viewport
  or too small for the mascot are skipped.
- `scroll: 'follow'` keeps active events attached to their habitats while
  the document scrolls: the layer is placed in document coordinates and
  moves with the page. Scrolling inside a nested scroll container, or a
  fixed or sticky habitat that stays put while the page scrolls, still ends
  the affected event. The default, `'cancel'`, ends every event on
  scroll as before.
- Exits replace the abrupt removal of a mascot with a short animation.
  Register them with `registerExit(id, exit)`; `retreat()`, `dissolve()`,
  `dive()` and `pop()` are generic exit factories, the last three taking a
  `color` string or `(selection) => string`. When an event is cancelled
  for a reason in `exitOn` (default `pointer`, `geometry`, `scroll` and
  `cancelled`), a random eligible exit plays first, avoiding the previous
  one when possible, and `finished` resolves after it. A behavior can end
  with `await context.exit(name?)`. No exit plays when the mascot is not
  mostly visible, under reduced motion, in a hidden document, or on
  `stop()`, `pause()` and removed registrations, which still end events
  at once. `maxExitDuration` (default 1500 ms) bounds every exit.
- `runner()`, `peekaboo()` and `headingVisitor()` are generic behavior
  factories. A mascot can provide `run`, `walk` and `wave` poses.
  Optional missing poses are ignored. Custom behaviors can require poses,
  restrict habitats, declare a weight and use `place`, `move`, `wait` and
  `pose` on their abortable context. Keep execution cancellation-aware,
  and let the context manage animation and waiting resources.

## Rendering and browser support

Import is ESM and does not access the DOM. Start or trigger after mounting.
Use a normal browser document with SVG, Web Animations, CSS containment,
media query listeners and MutationObserver. ResizeObserver and visual
viewport listeners are used when available. Chromium is verified.
Use a normal, untransformed document root for viewport-fixed positioning.
The application owns the placement and clearance of decorative surfaces.

Each event owns a clipped, inert, pointer-transparent overlay. While an
exit plays, its effects may draw up to 1.5 times the mascot size outside
the area; the overlay still never affects layout. Scrolling (in the
default mode), geometry changes, removal, visibility, focus on a registered control and
reduced motion are handled by browser events and active-only observers.
By default reduced motion disables temporary animation. A nonzero
`pointerRadius` in CSS pixels avoids starting or cancels an event near a
pointer. It never makes the layer interactive. Avoid page-wide or
content-bearing habitats even though registration technically permits them.
Provide fresh trusted SVG elements from application-owned factories.

## Local site and lab

```bash
npm ci
npm test
npm run test:browser
python3 -m http.server 4281 --bind 127.0.0.1
```

Open <http://127.0.0.1:4281/> for the Ebiks site and
<http://127.0.0.1:4281/demo/> for the lab. The site (`index.html`,
`landing/`) keeps up to seven visitors from a cast of five original Ebiks
busy at once, with custom rail, hop and peek-over behaviors, greetings, a
pause control and exit demonstrations. The lab has two Ebiks, the three
engine behaviors, every exit and start, stop, pause and resume controls.
See [mounting examples](examples/README.md) for framework lifecycles.

`npm run site` assembles the published site in `site/`, with `robots.txt` and
`sitemap.xml`. Pages link to each other and to assets relatively; `SITE_URL`
sets the address used in canonical, Open Graph and sitemap URLs, and the
default is the address written in the pages. `.github/workflows/pages.yml`
builds the site on pull requests as a downloadable artifact and publishes it
to GitHub Pages on pushes to `main`, taking `SITE_URL` from the Pages
settings of the repository. After changing the custom domain there, run the
workflow once by hand.

`brand/` holds the mark, the link preview image and the icons. Run
`npm run brand` after changing `brand/mark.svg`, `brand/og-source.html` or
the cast. Headings use [Fredoka](https://github.com/hafontia/Fredoka-One)
under the [SIL Open Font License](brand/OFL-fredoka.txt).

## Related implementations

[react-shimeji](https://github.com/CarbonNeuron/react-shimeji) exposes a
framework-independent Shimeji engine with character loading, registered
platforms and React bindings. Its root package metadata declares MIT, and
the GitHub license endpoint does not expose a repository license.
[web-mascot](https://github.com/CommentOut64/web-mascot) documents
`configure` and `createMascot`, with separately served sprite packs. Its
repository license could not be verified.
[webmeji](https://github.com/lars-rooij/webmeji) uses script configuration
and continuous spawning/dragging under Unlicense.
[desksprite](https://github.com/welltilln/desksprite) is an MIT-licensed
standalone widget with drag and motion, and
[oneko.js](https://github.com/adryd325/oneko.js) is an MIT-licensed
cursor-following script with a replaceable sprite. No code or asset from
these projects is incorporated.
