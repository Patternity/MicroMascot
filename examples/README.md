# Framework mounting

In each example, `create` registers the mascot, behavior and an explicitly
selected habitat on a fresh instance, as in the main README. It returns the
instance after calling `start()`.

## Vanilla

```js
const surface = document.querySelector('#decorative-rail');
const engine = surface ? create(surface) : undefined;
function unmount() { engine?.destroy(); }
```

## React

```tsx
const rail = useRef<HTMLDivElement>(null);
useEffect(() => {
  const engine = rail.current ? create(rail.current) : undefined;
  return () => engine?.destroy();
}, []);
return <div ref={rail} aria-hidden="true" />;
```

## Vue

```ts
const rail = ref<HTMLDivElement>();
let engine: MascotEngine | undefined;
onMounted(() => { if (rail.value) engine = create(rail.value); });
onBeforeUnmount(() => engine?.destroy());
// In the template, use <div ref="rail" aria-hidden="true"></div>.
```

## Svelte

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

For dynamic UI, unregister a departed habitat on unmount or dispose the
whole engine for a bounded surface. When using route transitions or SSR,
create the engine on the client after the intended nodes are mounted.
