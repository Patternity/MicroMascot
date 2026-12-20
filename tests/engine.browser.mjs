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
  await page.getByLabel('Mascot').selectOption('orbiter');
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
