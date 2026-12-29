# Framework mounting

Four ways to lend a cat a ledge,<br>
four ways to take it down.<br>
Wait for the rail to meet the DOM<br>
before you bring the cat to town.

## The shared helper

`create(surface)` is yours to write.<br>
Follow the [install example](../README.md#install) below the import line.<br>
Give a fresh engine its mascot and its run,<br>
register `surface` as the rail, call `start()`, then return<br>
the engine when you’re done.

## Vanilla

Find the rail. If none is there,<br>
leave the space to empty air.

```js
const surface = document.querySelector('#decorative-rail');
const engine = surface ? create(surface) : undefined;
function unmount() { engine?.destroy(); }
```

## React

A ref to find it, one effect to stay,<br>
a cleanup for the day it goes away.

```tsx
const rail = useRef<HTMLDivElement>(null);
useEffect(() => {
  const engine = rail.current ? create(rail.current) : undefined;
  return () => engine?.destroy();
}, []);
return <div ref={rail} aria-hidden="true" />;
```

## Vue

When the rail mounts, let paws alight.<br>
Before it leaves, clear all in sight.

```ts
const rail = ref<HTMLDivElement>();
let engine: MascotEngine | undefined;
onMounted(() => { if (rail.value) engine = create(rail.value); });
onBeforeUnmount(() => engine?.destroy());
// In the template, give the rail a name.
// The ref above should read the same.
// <div ref="rail" aria-hidden="true"></div>
```

## Svelte

Bind the rail, then mount the show.<br>
Return the function that lets it go.

```svelte
<script>
  import { onMount } from 'svelte';
  let rail;
  onMount(() => {
    const engine = create(rail);
    return () => engine.destroy();
  });
</script>
<div bind:this={rail} aria-hidden="true"></div>
```

## Routing and SSR

If one ledge goes and others stay,<br>
`unregisterHabitat(id)` takes just that one away.<br>
When the whole surface goes, call `destroy()`.<br>
Build the next engine on the client<br>
once the next route’s nodes are in place.
