<!-- site-name: Ebiks -->
<!-- site-description: We’re Ebiks. Every line you see could be a tightrope built for three. Tiny SVG visitors for the web, powered by MicroMascot Engine. -->

# Ebiks

**Your page. Our stage.**

![Sprout winks over a code window. Finch and Bolt stand beside it.](brand/og.png)

We’re Ebiks. Every line you see<br>
could be a tightrope built for three.<br>
Scroll slowly. See those ears poke through?<br>
That button’s playing peekaboo.

[Meet the Ebiks](https://ebiks.day/) · [Try the lab](https://ebiks.day/demo/) · [Install](#install) · [API](#api-and-lifecycle) · [Examples](examples/README.md) · [npm](https://www.npmjs.com/package/@patternity/micromascot)

One **Ebik** on a heading,<br>
two **Ebiks** on a line.<br>
In code we’re called *mascots*.<br>
That paw print there is mine.

# MicroMascot Engine

**0.3.0** · [MIT](LICENSE) · ESM · TypeScript · No runtime dependencies

A little engine sends us out<br>
as SVGs to roam about.<br>
We walk the paths you register.<br>
No path? You won’t disturb a whisker.

## Install

```bash
npm install @patternity/micromascot
```

Give me a rail, a strip of air,<br>
a `#decorative-rail` with room to spare.<br>
When the browser has mounted the page below,<br>
register a dot and let it go.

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
// When the rail comes down, the show is through.
// Call engine.destroy() to clear the stage, too.
```

`start()` waits for the clock to chime.<br>
For a first look before that time,<br>
call `engine.trigger({ behavior: 'run' })`<br>
once the rail is in view.

## API and lifecycle

### Registration

One name per entry, steady and unique.<br>
A blank or duplicate ID will throw.<br>
Remove a guest, a perch, a trick mid-leap,<br>
and every act that needs it has to go.

| Registry | Add | Remove |
| --- | --- | --- |
| Ebik | `registerMascot(id, mascot)` | `unregisterMascot(id)` |
| Behavior | `registerBehavior(id, behavior)` | `unregisterBehavior(id)` |
| Habitat | `registerHabitat(habitat)` | `unregisterHabitat(id)` |
| Exit | `registerExit(id, exit)` | `unregisterExit(id)` |

Take an exit off the bill,<br>
and one in progress plays out still.

### Controls

| Call | What happens |
| --- | --- |
| `start()` | One random timeout starts the wait. The first guest comes when it rings. |
| `pause()` | Clear the clock and end the show. Manual visits pause as well. |
| `resume()` | If the clock was running, let it ring again. |
| `stop()` | End the visits, stop the clock. A manual guest may still come calling. |
| `destroy()` | Stop the clock and clear each name. This engine cannot start again. |
| `cancelAll()` | End the visits in the room. Leave the schedule free to run. |
| `state` | Read `status`, `active`, `scheduled` and the size of each registry. |

### A single visit

`trigger({ habitat?, mascot?, behavior? })`

Name a perch, a guest, a part,<br>
or leave the choice to chance.<br>
One call, one visit, even when stopped.<br>
No timer set for a second dance.

No match, no room, or motion barred?<br>
The answer is `undefined`.<br>
Otherwise you get a handle<br>
with these three things to find.

| `EventHandle` | Result |
| --- | --- |
| `selection` | `{ habitat, mascot, behavior }` |
| `cancel()` | Request cancellation, with an exit if eligible. |
| `finished` | A promise of `completed`, `cancelled` with a possible `reason`, or `error` with the error. |

### Timing and selection

| `EngineOptions` | Default | Unit |
| --- | --- | --- |
| `spawnInterval` | `[30000, 180000]` | ms, from 30 to 180 seconds |
| `maxActiveEvents` | `1` | concurrent visits |
| `random` | `Math.random` | sample in [0, 1) |
| `pointerRadius` | `0` | CSS pixels |
| `respectReducedMotion` | `true` | boolean |
| `scroll` | `'cancel'` | `'cancel'` or `'follow'` |
| `layerIndex` | `2` | CSS z-index |
| `maxExitDuration` | `1500` | ms |
| `attribution` | `false` | boolean or `{ label }` |

The draw begins with triples that can play.<br>
A busy element is kept aside.<br>
Change both the act and setting if we may,<br>
then one, then neither if the choice is tight.

`weight` tips the draw toward a favored routine.<br>
Inject `random` to repeat a scene.<br>
Pass `document` to choose the stage we’re on.<br>
Let `onError` hear of things gone wrong.

### Habitats

| `type` | Resolver | Stage |
| --- | --- | --- |
| `horizontal-path` | `horizontalPath` | Along a line, just high enough for feet |
| `button-hideout` | `buttonHideout` | To the right of a control, a small retreat |
| `heading` | `headingEdge` | A ledge above a heading, clear of type |
| `decorative-region` | `decorativeRegion` | The element’s own bounds, from side to side |

For other kinds, let `geometry(anchor, size)` decide.<br>
Return `{ left, top, width, height }` in viewport space<br>
or `undefined` if there’s no place.<br>
To start, the guest must fit inside<br>
and the whole stage must be in view.

On a path or a heading the ends are thin air,<br>
so a guest melts away as it steps out of there.<br>
Behind buttons and regions the cut is clean.<br>
Set `ends: 'fade'` or `'clip'` to choose the scene.<br>
At the edge of the window it always clips.

Keep reading rooms and busy forms clear.<br>
No page-wide stage. A little ledge will do.<br>
The engine checks the bounds you give.<br>
The room around the words is up to you.

### Behaviors and poses

`runner()` races down the line.<br>
`peekaboo()` slips out of sight.<br>
`headingVisitor()` hops and waves,<br>
then walks above the words you write.

A `decorative-region` can host all three.<br>
Give a guest `run`, `walk` and `wave` as you please.<br>
Missing optional poses pass unseen.<br>
Use `requires` for poses a guest must bring.

For custom acts, choose `habitats` and `weight`.<br>
Let `eligible` decide who takes the floor.<br>
In `run(context)` use `place`, `move`, `pose` and `wait`.<br>
Watch `signal` and stop when it asks for no more.

### Scrolling

With `scroll: 'follow'` I ride my line<br>
as you scroll past these words of mine.<br>
The layer travels with the page,<br>
though you may scroll beyond the stage.

A nested scroll can pull my perch astray.<br>
A fixed or sticky one may stay behind.<br>
If perch and layer part, I go.<br>
With `'cancel'`, any scroll will end the show.

### Exits

`retreat()` runs for the horizon.<br>
`dissolve()` sends specks into the air.<br>
`dive()` leaves two rings behind.<br>
`pop()` scatters droplets everywhere.

For the last three, choose a `color` by name<br>
or pass `(selection) => string` to tint each guest.<br>
The engine draws by `weight` from eligible exits<br>
and gives the last one, when it can, a rest.

**`exitOn` default** · `['pointer', 'geometry', 'scroll', 'cancelled']`

When a listed reason calls time on the show,<br>
at least half the guest must be inside the stage.<br>
An eligible exit plays before we go.<br>
`finished` waits until we leave the page.

Call `await context.exit()` to let chance choose,<br>
or `await context.exit('pop')` if that’s the name to use.<br>
Then return. If no exit fits, the wait is through.<br>
`maxExitDuration` bounds the last act for you.

A hidden tab, a pause, a stop,<br>
a removed guest, act or perch,<br>
or reduced motion under the default rules<br>
brings the curtain down at once.

### Attribution

No badge, no link, no line to keep.<br>
Leave this alone and not a peep.<br>
But if you’d like to share the fun,<br>
set `attribution: true` and you’re done.

```ts
const engine = new MascotEngine({ attribution: true });
// Or in your own words: { attribution: { label: 'Adopt an Ebik' } }
```

Right-click a guest, or press and hold,<br>
and one small menu will unfold:<br>
**Get your own Ebik** links to our door.<br>
It opens a new tab, sends no referrer, does no more.

A guest holds still beneath the pointer then,<br>
and `pointerRadius` won’t shoo it again<br>
unless a habitat sets `onPointerNear: 'cancel'`.<br>
Left clicks pass through. Off the guest, right clicks do as well.

Hold Shift for the browser’s own menu.<br>
If your page has a menu, it goes first.<br>
The menu shows up with a mouse or on touch<br>
where a long press sends `contextmenu`.

## Rendering and browser support

Import the ESM before the page is there.<br>
Call `start()` or `trigger()` once the browser mounts the scene.<br>
Keep the root untransformed. Give the stage some air.<br>
Make every SVG root fresh, from a factory you trust.

Each visit has a clipped, inert layer of its own.<br>
Clicks pass through and focus stays below.<br>
At curtain call a spark may fly<br>
beyond the bounds as we say goodbye.

**Exit margin in CSS pixels** · `Math.ceil(1.5 * Math.max(size.width, size.height))`

A focused control is left in peace.<br>
With `pointerRadius` above zero, visits cease<br>
or wait to start when the pointer comes near.<br>
Reduced motion keeps the stage clear.

| Browser support | APIs |
| --- | --- |
| Required | SVG, Web Animations, CSS containment, media query listeners, `MutationObserver` |
| When available | `ResizeObserver` and visual viewport listeners |
| Tested | Chromium |

Observers watch for changes while we play.<br>
Remove a perch or change its size, they know.<br>
When the last small footsteps fade away,<br>
the watchers pack their bags and go.

## Local site and lab

```bash
npm ci
npm test
npm run test:browser
python3 -m http.server 4281 --bind 127.0.0.1
```

[The site](http://127.0.0.1:4281/) · `index.html` and `landing/`<br>
Five faces, up to seven guests at play.<br>
Pause the cast and still you’ll find a way<br>
to call a guest to wave or say goodbye.<br>
Choose an exit or press **Say hi**.

[The lab](http://127.0.0.1:4281/demo/) · `demo/`<br>
Two guests, three acts and exits four.<br>
Start, pause, resume or stop the clock.<br>
If you’d like a guest to knock<br>
on your own site’s door,<br>
[try Vanilla JS, React, Vue or Svelte](examples/README.md).

### Build and deployment

Relative links from page to page<br>
will find their way on any stage.<br>
For links that need a full address,<br>
set `SITE_URL` before the build.

| Build | Result |
| --- | --- |
| `npm run site` | `site/` with `robots.txt` and `sitemap.xml` |
| `SITE_URL` | Base for canonical links, social cards and the sitemap. Defaults to the address in the source pages. |
| `npm run brand` | Icons and social card from `brand/mark.svg`, `brand/og-source.html` and the cast |

[The Pages workflow](.github/workflows/pages.yml) builds each pull request.<br>
Download the site and put it to the test.<br>
A push to `main` puts the site on display.<br>
GitHub Pages supplies `SITE_URL` along the way.<br>
When you change the domain in the Pages settings,<br>
run the workflow once by hand.

Change the cast, the card or the mark you drew?<br>
Run `npm run brand` to bring the pictures up to date, too.

**Typefaces** · SIL Open Font License<br>
[Fredoka](https://github.com/hafontia/Fredoka-One) for headings and buttons · [license](brand/OFL-fredoka.txt)<br>
[Nunito Sans](https://github.com/Fonthausen/NunitoSans) for text · [license](brand/OFL-nunito-sans.txt)<br>
[JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) for code · [license](brand/OFL-jetbrains-mono.txt)

## Support the project

Ebiks are free to live on your website without any mandatory branding or attribution.
If you enjoy the project and want to help more people discover it,
[take a badge, a banner, an icon](https://ebiks.day/#support) or add this line to your README:

```markdown
Powered by [Ebiks](https://ebiks.day/)
```

## Related implementations

Other little feet have crossed the glass.<br>
These are the neighbors we watched pass.<br>
We brought no code or artwork home.<br>
The cast and engine are our own.

| Project | Notes from the original review |
| --- | --- |
| [react-shimeji](https://github.com/CarbonNeuron/react-shimeji) | Character loading, platforms, a standalone engine and React bindings. Root package marked MIT. No license found through the GitHub license endpoint. |
| [web-mascot](https://github.com/CommentOut64/web-mascot) | `configure`, `createMascot` and separately served sprite packs. License unverified. |
| [webmeji](https://github.com/lars-rooij/webmeji) | Script configuration, continuous spawning and dragging. Unlicense. |
| [desksprite](https://github.com/welltilln/desksprite) | A standalone widget with dragging and motion. MIT. |
| [oneko.js](https://github.com/adryd325/oneko.js) | A cursor chase with a replaceable sprite. MIT. |
