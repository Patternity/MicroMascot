# MicroMascot Engine

A lightweight engine for living web interfaces. It schedules occasional
SVG visitors in decorative habitats explicitly registered by the application.

## Install the preview package

The intended npm identity is `@patternity/micromascot`. The 0.1.0 preview
is a local tarball. Run `npm pack` in this repository and install that
file in the consumer until a registry release is approved.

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

Each event owns a clipped, inert, pointer-transparent overlay. Scrolling,
geometry changes, removal, visibility, focus on a registered control and
reduced motion are handled by browser events and active-only observers.
By default reduced motion disables temporary animation. A nonzero
`pointerRadius` in CSS pixels avoids starting or cancels an event near a
pointer. It never makes the layer interactive. Avoid page-wide or
content-bearing habitats even though registration technically permits them.
Provide fresh trusted SVG elements from application-owned factories.

## Local lab

```bash
npm ci
npm test
npm run test:browser
python3 -m http.server 4281 --bind 127.0.0.1
```

Open <http://127.0.0.1:4281/demo/>. The lab has two original SVG mascots,
three preview behaviors and start, stop, pause and resume controls.
See [mounting examples](examples/README.md) for framework lifecycles.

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
