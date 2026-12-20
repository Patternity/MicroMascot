import assert from 'node:assert/strict';
import test from 'node:test';
import { MascotEngine, runner, peekaboo, headingVisitor } from '../dist/index.js';

const mascot = { width: 10, height: 12, render() { throw new Error('SSR rendering should not run'); } };
test('ESM import and registration are SSR safe and registries are per-instance', () => {
  const a = new MascotEngine();
  const b = new MascotEngine();
  a.registerMascot('sample', mascot);
  a.registerBehavior('run', runner());
  a.registerBehavior('peek', peekaboo());
  a.registerBehavior('visit', headingVisitor());
  assert.equal(a.state.mascots, 1);
  assert.equal(a.state.behaviors, 3);
  assert.equal(b.state.mascots, 0);
  assert.throws(() => a.registerMascot('sample', mascot), /duplicate/);
  assert.throws(() => a.registerHabitat({ id: 'x', element: {}, type: 'custom', behaviors: [] }), /resolver/);
  assert.throws(() => a.start(), /mounted browser document/);
  a.unregisterBehavior('run');
  assert.equal(a.state.behaviors, 2);
  assert.equal(a.unregisterMascot('sample'), true);
  assert.equal(a.unregisterMascot('sample'), false);
  a.destroy();
  a.destroy();
  a.start();
  assert.equal(a.state.status, 'destroyed');
  assert.throws(() => a.registerMascot('later', mascot), /destroyed/);
});
test('invalid input is rejected before timers or rendering', () => {
  assert.throws(() => new MascotEngine({ spawnInterval: [1, 200] }), /options/);
  assert.throws(() => new MascotEngine({ maxActiveEvents: 0 }), /options/);
  assert.throws(() => new MascotEngine().registerMascot('x', { ...mascot, width: 0 }), /dimensions/);
  assert.throws(() => new MascotEngine().registerBehavior('x', { ...runner(), weight: NaN }), /weight/);
});
