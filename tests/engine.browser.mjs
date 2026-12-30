import { expect, test } from '@playwright/test';

async function fixture(page) {
  await page.goto('/demo/');
  await page.evaluate(async () => {
    const { MascotEngine } = await import('/dist/index.js');
    window.testEngine = (options = {}) => {
      const engine = new MascotEngine(options);
      const render = document => document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      engine.registerMascot('plain', { width: 15, height: 15, render });
      engine.registerMascot('posed', { width: 15, height: 15, render, poses: { walk: { keyframes: [], timing: {} } } });
      engine.registerBehavior('light', { weight: 1, run: context => { context.place({x:0,y:0}); return context.wait(10000); } });
      engine.registerBehavior('heavy', { weight: 9, run: context => context.wait(10000) });
      engine.registerBehavior('skill', { requires: ['walk'], habitats: ['decorative-region'], run: () => undefined });
      engine.registerBehavior('broken', { run: () => { throw new Error('behavior fixture'); } });
      for (let i=0; i<2; i++) {
        const node = document.createElement('div');
        node.id = 'surface-' + i;
        node.style.cssText = `position:fixed;left:40px;top:${175+i*65}px;width:200px;height:40px;pointer-events:none`;
        document.body.append(node);
        engine.registerHabitat({ id: node.id, element: node, type: 'decorative-region', behaviors: ['light','heavy','skill','broken'] });
      }
      return engine;
    };
  });
}

test('allowlisting, capabilities, weighted selection, completion and limits', async ({ page }) => {
  await fixture(page);
  const result = await page.evaluate(async () => {
    const engine = window.testEngine({ random: () => .3 });
    const unexpected = engine.trigger({ habitat:'absent' });
    const incompatible = engine.trigger({ behavior:'skill', mascot:'plain' });
    const chosen = engine.trigger({ habitat:'surface-0', mascot:'plain' });
    const limited = engine.trigger({ habitat:'surface-1' });
    chosen.cancel();
    const cancelled = await chosen.finished;
    const complete = await engine.trigger({ behavior:'skill', mascot:'posed' }).finished;
    const broken = await engine.trigger({ behavior:'broken' }).finished;
    const removed = engine.trigger({ behavior:'light' });
    engine.unregisterBehavior('light');
    const onRemove = await removed.finished;
    const layers = document.querySelectorAll('[data-micro-mascot-layer]').length;
    engine.destroy();
    return { unexpected, incompatible, limited, picked:chosen.selection.behavior, cancelled, complete, broken:broken.status, onRemove, layers };
  });
  expect(result).toEqual({ unexpected:undefined, incompatible:undefined, limited:undefined, picked:'heavy', cancelled:{status:'cancelled',reason:'cancelled'}, complete:{status:'completed'},
    broken:'error', onRemove:{status:'cancelled',reason:'behavior-removed'}, layers:0 });
});

test('one bounded scheduler, deterministic timing, pause and visibility', async ({ page }) => {
  await fixture(page);
  await page.clock.install({ time: new Date(2026, 0, 1) });
  await page.clock.pauseAt(new Date(2026, 0, 1, 0, 0, 5));
  await page.evaluate(() => {
    window.engine = window.testEngine({ random: () => 0, spawnInterval: [1000, 2000] });
    engine.start();
    engine.start();
  });
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
  await page.clock.runFor(999);
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
  await page.clock.runFor(1);
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(1);
  await page.evaluate(() => {
    engine.pause();
    engine.pause();
    engine.resume();
    engine.resume();
    Object.defineProperty(document,'hidden',{ configurable:true,value:true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(5000);
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
  expect(await page.evaluate(() => engine.state.scheduled)).toBe(false);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(1100);
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(1);
  await page.evaluate(() => { engine.stop(); engine.stop(); engine.destroy(); engine.destroy(); });
  await page.clock.runFor(5000);
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
});

test('detachment, geometry invalidation, proximity and reduced motion clean active layers', async ({ page }) => {
  await fixture(page);
  await page.evaluate(() => {
    window.engine = window.testEngine({ pointerRadius: 12, maxActiveEvents: 2 });
    window.first = engine.trigger({ habitat:'surface-0', behavior:'light' });
    window.second = engine.trigger({ habitat:'surface-1', behavior:'light' });
  });
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(2);
  await page.evaluate(() => {
    document.querySelector('#surface-0').remove();
    document.querySelector('#surface-1').style.left = '70px';
  });
  expect(await page.evaluate(async () => [(await first.finished).reason,(await second.finished).reason])).toEqual(['geometry','geometry']);
  await page.evaluate(() => {
    window.third = engine.trigger({ habitat:'surface-1', behavior:'light' });
  });
  await page.mouse.move(72, 240);
  expect(await page.evaluate(async () => (await third.finished).reason)).toBe('pointer');
  await page.mouse.move(800, 700);
  await page.evaluate(() => { window.fourth = engine.trigger({ habitat:'surface-1', behavior:'light' }); });
  await page.emulateMedia({ reducedMotion:'reduce' });
  expect(await page.evaluate(async () => (await fourth.finished).reason)).toBe('environment');
  expect(await page.evaluate(() => engine.trigger())).toBeUndefined();
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
});

test('demo Runner, Peekaboo and Heading Visitor preserve control and layout', async ({ page }) => {
  await page.goto('/demo/');
  const layers = page.locator('[data-micro-mascot-layer]');
  const documentSize = () => page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
  const initial = await documentSize();
  for (const [label, habitat] of [['Runner','rail'],['Peekaboo','hideout'],['Heading Visitor','heading']]) {
    await page.getByRole('button',{name:label}).click();
    const layer = layers.filter({ visible:true });
    await expect(layer).toHaveAttribute('data-micro-mascot-layer',habitat);
    await expect(layer).toHaveAttribute('aria-hidden','true');
    await expect(layer).toHaveCSS('pointer-events','none');
    await expect(layer).toHaveCSS('overflow','hidden');
    expect(await documentSize()).toEqual(initial);
    await expect(layers).toHaveCount(0);
  }
  await page.getByLabel('Ebik').selectOption('orbiter');
  await page.getByRole('button',{name:'Peekaboo'}).click();
  await expect(layers).toHaveCount(1);
  await page.getByRole('button',{name:'Check control'}).click();
  await expect(page.getByText('Control received the click.')).toBeVisible();
  await expect(layers).toHaveCount(0);
});

test('viewport changes invalidate bounds and destruction balances listeners and timers', async ({ page }) => {
  await fixture(page);
  await page.evaluate(() => {
    const windowCounts = { adds: 0, removes: 0, startedTimers: 0, clearedTimers: 0 };
    window.windowCounts = windowCounts;
    const add = window.addEventListener.bind(window);
    const remove = window.removeEventListener.bind(window);
    const timer = window.setTimeout.bind(window);
    const clear = window.clearTimeout.bind(window);
    window.addEventListener = (...args) => { windowCounts.adds++; return add(...args); };
    window.removeEventListener = (...args) => { windowCounts.removes++; return remove(...args); };
    window.setTimeout = (...args) => { windowCounts.startedTimers++; return timer(...args); };
    window.clearTimeout = (...args) => { windowCounts.clearedTimers++; return clear(...args); };
    window.engine = window.testEngine({ spawnInterval: [20000,20000] });
    engine.start();
    window.resized = engine.trigger({ behavior:'light', habitat:'surface-0' });
  });
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(1);
  await page.setViewportSize({ width: 180, height: 900 });
  expect(await page.evaluate(async () => (await resized.finished).reason)).toBe('geometry');
  const metrics = await page.evaluate(() => { engine.destroy(); return windowCounts; });
  expect(metrics.adds).toBe(metrics.removes);
  expect(metrics.startedTimers).toBe(2);
  expect(metrics.clearedTimers).toBe(2);
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
});

async function flowFixture(page, options) {
  await page.goto('/demo/');
  await page.evaluate(async options => {
    const { MascotEngine } = await import('/dist/index.js');
    const spacer = document.createElement('div');
    spacer.style.height = '4000px';
    document.body.append(spacer);
    const node = document.createElement('div');
    node.id = 'flow';
    node.style.cssText = 'position:absolute;left:40px;top:300px;width:200px;height:40px';
    document.body.append(node);
    const scroller = document.createElement('div');
    scroller.style.cssText = 'position:absolute;left:300px;top:300px;width:220px;height:60px;overflow:auto';
    scroller.innerHTML = '<div style="height:400px"><div id="nested" style="margin-top:10px;width:200px;height:40px"></div></div>';
    document.body.append(scroller);
    window.scroller = scroller;
    const engine = new MascotEngine({ ...options, onError: error => { window.failure = String(error); } });
    window.engine = engine;
    engine.registerMascot('plain', { width: 15, height: 15, render: document => document.createElementNS('http://www.w3.org/2000/svg', 'svg') });
    engine.registerBehavior('stay', { run: context => { context.place({ x: 20, y: 10 }); return context.wait(10000); } });
    engine.registerBehavior('hidden', { run: context => context.wait(10000) });
    engine.registerBehavior('leave', { run: async context => { context.place({ x: 20, y: 10 }); await context.exit(); } });
    engine.registerHabitat({ id: 'flow', element: node, type: 'decorative-region', behaviors: ['stay', 'hidden', 'leave'] });
    engine.registerHabitat({ id: 'nested', element: document.querySelector('#nested'), type: 'decorative-region', behaviors: ['stay'] });
  }, options);
}

test('follow mode keeps events attached through page scrolling and ends them on nested scrolling', async ({ page }) => {
  await flowFixture(page, { scroll: 'follow' });
  const result = await page.evaluate(async () => {
    const event = engine.trigger({ habitat: 'flow', behavior: 'stay' });
    const layer = document.querySelector('[data-micro-mascot-layer="flow"]');
    const before = layer.getBoundingClientRect().top;
    window.scrollBy(0, 120);
    await new Promise(done => setTimeout(done, 300));
    const anchor = document.querySelector('#flow').getBoundingClientRect().top;
    const after = layer.getBoundingClientRect().top;
    const alive = engine.state.active.length;
    event.cancel();
    await event.finished;
    window.scrollTo(0, 0);
    const nested = engine.trigger({ habitat: 'nested', behavior: 'stay' });
    scroller.scrollTop = 20;
    const nestedOutcome = await nested.finished;
    const pinned = document.createElement('div');
    pinned.style.cssText = 'position:fixed;left:40px;top:500px;width:200px;height:40px';
    document.body.append(pinned);
    engine.registerHabitat({ id: 'pinned', element: pinned, type: 'decorative-region', behaviors: ['stay'] });
    const fixed = engine.trigger({ habitat: 'pinned', behavior: 'stay' });
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    window.scrollBy(0, 80);
    return { before, after, anchor, alive, nested: nestedOutcome, fixed: await fixed.finished };
  });
  expect(result.alive).toBe(1);
  expect(result.before - result.after).toBeCloseTo(120, 0);
  expect(result.after).toBeCloseTo(result.anchor, 0);
  expect(result.nested).toEqual({ status: 'cancelled', reason: 'scroll' });
  expect(result.fixed).toEqual({ status: 'cancelled', reason: 'scroll' });
});

test('cancel mode still ends events on scroll', async ({ page }) => {
  await flowFixture(page, {});
  const outcome = await page.evaluate(async () => {
    const event = engine.trigger({ habitat: 'flow', behavior: 'stay' });
    window.scrollBy(0, 50);
    return event.finished;
  });
  expect(outcome).toEqual({ status: 'cancelled', reason: 'scroll' });
});

test('exits play on cancellation, on request and never when motion must stop', async ({ page }) => {
  await flowFixture(page, { scroll: 'follow' });
  const result = await page.evaluate(async () => {
    const log = [];
    engine.registerExit('slow', {
      async run(context) {
        log.push(context.reason);
        await context.animate(context.actor, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 });
      },
    });
    const layerOf = () => document.querySelector('[data-micro-mascot-layer="flow"]');

    const cancelled = engine.trigger({ habitat: 'flow', behavior: 'stay' });
    await new Promise(done => setTimeout(done, 50));
    cancelled.cancel();
    const during = { present: !!layerOf(), overflow: layerOf()?.style.overflow };
    const first = await cancelled.finished;
    const afterFirst = !!layerOf();

    const interrupted = engine.trigger({ habitat: 'flow', behavior: 'stay' });
    await new Promise(done => setTimeout(done, 50));
    interrupted.cancel();
    engine.stop();
    const stopped = { outcome: await interrupted.finished, present: !!layerOf() };

    const unseen = engine.trigger({ habitat: 'flow', behavior: 'hidden' });
    unseen.cancel();
    const hidden = { outcome: await unseen.finished, present: !!layerOf() };

    const requested = await engine.trigger({ habitat: 'flow', behavior: 'leave' }).finished;
    return { log, during, first, afterFirst, stopped, hidden, requested, layers: document.querySelectorAll('[data-micro-mascot-layer]').length };
  });
  expect(result.log).toEqual(['cancelled', 'cancelled', 'behavior']);
  expect(result.during).toEqual({ present: true, overflow: 'clip' });
  expect(result.first).toEqual({ status: 'cancelled', reason: 'cancelled' });
  expect(result.afterFirst).toBe(false);
  expect(result.stopped).toEqual({ outcome: { status: 'cancelled', reason: 'cancelled' }, present: false });
  expect(result.hidden).toEqual({ outcome: { status: 'cancelled', reason: 'cancelled' }, present: false });
  expect(result.requested).toEqual({ status: 'completed' });
  expect(result.layers).toBe(0);
});

test('built-in exits finish, hide the mascot and stay within the time limit', async ({ page }) => {
  await flowFixture(page, { scroll: 'follow', maxExitDuration: 1500 });
  const result = await page.evaluate(async () => {
    const { retreat, dissolve, dive, pop } = await import('/dist/index.js');
    const exits = { retreat: retreat(), dissolve: dissolve({ color: '#08f' }), dive: dive({ color: () => '#08f' }), pop: pop({ color: '#08f' }) };
    const timings = {};
    for (const [name, exit] of Object.entries(exits)) {
      engine.registerExit(name, exit);
      engine.registerBehavior('use-' + name, { run: async context => { context.place({ x: 20, y: 10 }); await context.exit(name); } });
    }
    engine.unregisterHabitat('flow');
    engine.registerHabitat({ id: 'flow', element: document.querySelector('#flow'), type: 'decorative-region', behaviors: Object.keys(exits).map(name => 'use-' + name) });
    for (const name of Object.keys(exits)) {
      const started = performance.now();
      const outcome = await engine.trigger({ habitat: 'flow', behavior: 'use-' + name }).finished;
      timings[name] = { outcome: outcome.status, ms: performance.now() - started };
    }
    return { timings, failure: window.failure ?? null, layers: document.querySelectorAll('[data-micro-mascot-layer]').length };
  });
  expect(result.failure).toBeNull();
  expect(result.layers).toBe(0);
  for (const timing of Object.values(result.timings)) {
    expect(timing.outcome).toBe('completed');
    expect(timing.ms).toBeGreaterThan(250);
    expect(timing.ms).toBeLessThan(1500);
  }
});

test('a throwing exit predicate cannot block cancellation or strand another guest', async ({ page }) => {
  await flowFixture(page, { maxActiveEvents: 2 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const result = await page.evaluate(async () => {
    const checks = [];
    const exits = [];
    engine.registerExit('faulty', {
      eligible({ selection }) {
        checks.push(selection.habitat);
        if (selection.habitat === 'flow') throw new Error('exit predicate');
        return true;
      },
      run({ selection }) { exits.push(selection.habitat); },
    });
    const first = engine.trigger({ behavior: 'stay', habitat: 'flow' });
    const second = engine.trigger({ behavior: 'stay', habitat: 'nested' });
    await Promise.resolve();
    engine.cancelAll();
    const outcomes = await Promise.all([first.finished, second.finished]);
    return { checks, exits, outcomes, error: window.failure, active: engine.state.active.length };
  });
  expect(result).toEqual({
    checks: ['flow', 'nested'], exits: ['nested'], error: 'Error: exit predicate', active: 0,
    outcomes: [{ status: 'cancelled', reason: 'cancelled' }, { status: 'cancelled', reason: 'cancelled' }],
  });
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('each exit choice checks its candidates once and ignores unrelated named exits', async ({ page }) => {
  await flowFixture(page, {});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const result = await page.evaluate(async () => {
    const checks = [], exits = [];
    engine.registerExit('one', {
      eligible({ reason }) {
        if (checks.includes(reason)) throw new Error('duplicate check');
        checks.push(reason);
        return true;
      },
      run({ reason }) { exits.push(reason); },
    });
    const visit = engine.trigger({ behavior: 'stay' });
    await Promise.resolve();
    visit.cancel();
    const cancelled = await visit.finished;
    engine.registerExit('other', {
      eligible() { throw new Error('unrelated exit'); },
      run() {},
    });
    engine.registerBehavior('named', {
      async run(context) {
        context.place({ x: 5, y: 5 });
        await context.exit('one');
      },
    });
    engine.unregisterHabitat('flow');
    engine.registerHabitat({ id: 'flow', element: document.querySelector('#flow'), type: 'decorative-region', behaviors: ['named'] });
    const named = await engine.trigger({ behavior: 'named' }).finished;
    return { checks, exits, cancelled, named, error: window.failure ?? null };
  });
  expect(result).toEqual({
    checks: ['cancelled', 'behavior'], exits: ['cancelled', 'behavior'], error: null,
    cancelled: { status: 'cancelled', reason: 'cancelled' }, named: { status: 'completed' },
  });
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a behavior completing on abort leaves its cancellation exit in control', async ({ page }) => {
  await flowFixture(page, {});
  const result = await page.evaluate(async () => {
    engine.registerBehavior('until-abort', {
      run(context) {
        context.place({ x: 5, y: 5 });
        return new Promise(done => context.signal.addEventListener('abort', done, { once: true }));
      },
    });
    engine.unregisterHabitat('flow');
    engine.registerHabitat({ id: 'flow', element: document.querySelector('#flow'), type: 'decorative-region', behaviors: ['until-abort'] });
    let completed = false;
    engine.registerExit('last', { async run(context) { await context.wait(50); completed = true; } });
    const visit = engine.trigger({ behavior: 'until-abort' });
    await Promise.resolve();
    visit.cancel();
    return { outcome: await visit.finished, completed, active: engine.state.active.length };
  });
  expect(result).toEqual({ outcome: { status: 'cancelled', reason: 'cancelled' }, completed: true, active: 0 });
});

test('stopping an unresponsive exit clears its deadline immediately', async ({ page }) => {
  await flowFixture(page, { maxExitDuration: 60000 });
  const result = await page.evaluate(async () => {
    const set = window.setTimeout.bind(window);
    const clear = window.clearTimeout.bind(window);
    const deadlines = new Set();
    window.setTimeout = (callback, delay, ...args) => {
      const id = set(callback, delay, ...args);
      if (delay === 60000) deadlines.add(id);
      return id;
    };
    window.clearTimeout = id => { deadlines.delete(id); clear(id); };
    engine.registerExit('stuck', { run: () => new Promise(() => {}) });
    const visit = engine.trigger({ behavior: 'stay' });
    await Promise.resolve();
    visit.cancel();
    await Promise.resolve();
    const before = deadlines.size;
    engine.stop();
    return { before, outcome: await visit.finished, after: deadlines.size };
  });
  expect(result).toEqual({ before: 1, outcome: { status: 'cancelled', reason: 'cancelled' }, after: 0 });
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
});

async function visitor(page, options, habitat = {}) {
  await fixture(page);
  await page.mouse.move(900, 700);
  await page.evaluate(([options, habitat]) => {
    const engine = window.engine = window.testEngine({ pointerRadius: 24, ...options });
    const element = document.querySelector('#surface-0');
    engine.registerBehavior('still', { run: context => { context.place({ x: 80, y: 10 }); return context.wait(20000); } });
    engine.registerBehavior('cross', { run: context => context.move([{ x: 80, y: 10 }, { x: 180, y: 10 }], { duration: 2000 }) });
    engine.registerHabitat({ id: 'perch', element, type: 'decorative-region', behaviors: ['still', 'cross'], ...habitat });
    window.nativeMenus = 0;
    window.addEventListener('contextmenu', event => { if (!event.defaultPrevented) window.nativeMenus++; });
    element.style.pointerEvents = 'auto';
  }, [options, habitat]);
  return behavior => page.evaluate(behavior => Boolean(engine.trigger({ habitat: 'perch', behavior, mascot: 'plain' })), behavior);
}
const GUEST = [127, 192];

test('attribution stays off by default and guests still avoid the pointer', async ({ page }) => {
  const visit = await visitor(page, {});
  expect(await visit('still')).toBe(true);
  await page.mouse.move(...GUEST);
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
  await page.mouse.click(...GUEST, { button: 'right' });
  await expect(page.locator('[data-micro-mascot-menu]')).toHaveCount(0);
  expect(await page.evaluate(() => nativeMenus)).toBe(1);
});

test('attribution offers one link on the guest and leaves other clicks alone', async ({ page }) => {
  const visit = await visitor(page, { attribution: true });
  expect(await visit('still')).toBe(true);
  const menu = page.getByRole('menu');
  await page.mouse.click(60, 192, { button: 'right' });
  await expect(menu).toHaveCount(0);
  expect(await page.evaluate(() => nativeMenus)).toBe(1);
  await page.mouse.click(...GUEST, { button: 'right' });
  const link = page.getByRole('menuitem', { name: 'Get your own Ebik' });
  await expect(link).toBeFocused();
  await expect(link).toHaveAttribute('href', 'https://ebiks.day/#install');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  expect(await page.evaluate(() => nativeMenus)).toBe(1);
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await page.mouse.click(...GUEST, { button: 'right' });
  await expect(menu).toHaveCount(1);
  await page.mouse.click(600, 600);
  await expect(menu).toHaveCount(0);
  // A dialog over the guest keeps its own right click.
  await page.evaluate(() => {
    const cover = document.createElement('div');
    cover.id = 'cover';
    cover.style.cssText = 'position:fixed;inset:0;z-index:50';
    document.body.append(cover);
  });
  await page.mouse.click(...GUEST, { button: 'right' });
  await expect(menu).toHaveCount(0);
  await page.evaluate(() => document.querySelector('#cover').remove());
  await page.mouse.click(...GUEST, { button: 'right' });
  await expect(menu).toHaveCount(1);
  await page.evaluate(() => engine.destroy());
  await expect(menu).toHaveCount(0);
});

test('with attribution a guest pauses under the pointer and moves on after it', async ({ page }) => {
  const visit = await visitor(page, { attribution: { label: 'Adopt me' } });
  expect(await visit('cross')).toBe(true);
  const left = () => page.evaluate(() => document.querySelector('[data-micro-mascot-layer] svg')?.getBoundingClientRect().left);
  const now = await left();
  await page.mouse.move(now + 8, GUEST[1]);
  await page.mouse.move(await left() + 8, GUEST[1]);
  const held = await left();
  await page.waitForTimeout(300);
  expect(await left()).toBe(held);
  await page.mouse.click(held + 8, GUEST[1], { button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'Adopt me' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.mouse.move(900, 700);
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
});

test('a habitat can keep its guests shy, and a blank label is refused', async ({ page }) => {
  const visit = await visitor(page, { attribution: true }, { onPointerNear: 'cancel' });
  expect(await visit('still')).toBe(true);
  await page.mouse.move(...GUEST);
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
  expect(await page.evaluate(() => [{ label: ' ' }, 'yes', null].map(attribution => {
    try { window.testEngine({ attribution }); return 'accepted'; } catch (error) { return error.name; }
  }))).toEqual(['RangeError', 'RangeError', 'RangeError']);
});

test('guests fade at open ends and clip at walls and at the window edge', async ({ page }) => {
  await fixture(page);
  const masks = await page.evaluate(() => {
    const engine = window.testEngine({ maxActiveEvents: 9 });
    engine.registerBehavior('hold', { run: context => { context.place({ x: 0, y: 0 }); return context.wait(20000); } });
    const mask = (id, type, left, width, ends) => {
      const element = document.createElement('div');
      element.style.cssText = `position:fixed;top:300px;height:20px;left:${left}px;width:${width}px`;
      document.body.append(element);
      engine.registerHabitat({ id, element, type, behaviors: ['hold'], ...(ends && { ends }) });
      engine.trigger({ habitat: id, mascot: 'plain' });
      return document.querySelector(`[data-micro-mascot-layer="${id}"]`).style.maskImage;
    };
    const full = document.documentElement.clientWidth;
    const result = {
      heading: mask('a', 'heading', 40, 300), path: mask('b', 'horizontal-path', 40, 300), region: mask('c', 'decorative-region', 40, 300),
      whole: mask('d', 'horizontal-path', 0, full), clip: mask('e', 'heading', 40, 300, 'clip'), fade: mask('f', 'decorative-region', 40, 300, 'fade'),
      flush: mask('g', 'heading', 0, 300),
    };
    engine.destroy();
    return result;
  });
  for (const name of ['heading', 'path', 'fade']) expect(masks[name]).toMatch(/15px.*100% - 15px/);
  for (const name of ['region', 'whole', 'clip']) expect(masks[name]).toBe('');
  expect(masks.flush).toMatch(/ 0px.*100% - 15px/);
});
