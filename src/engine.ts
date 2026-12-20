import { resolveHabitat, unchanged } from './geometry.js';
import { renderEvent } from './motion.js';
import type { Behavior, Bounds, EngineOptions, EventHandle, EventOutcome, EventRequest, Habitat, Mascot, MascotSize, Selection } from './types.js';

type Candidate = {
  selection: Selection; habitat: Habitat; mascot: Mascot; behavior: Behavior; bounds: Bounds; size: MascotSize;
};

type Active = {
  candidate: Candidate; layer: HTMLElement; finish(outcome: EventOutcome): void;
};

export class MascotEngine {
  private readonly mascots = new Map<string, Mascot>();
  private readonly habitats = new Map<string, Habitat>();
  private readonly behaviors = new Map<string, Behavior>();
  private readonly active = new Set<Active>();
  private readonly interval: readonly [number, number];
  private readonly limit: number;
  private readonly random: () => number;
  private readonly pointerRadius: number;
  private running = false;
  private paused = false;
  private destroyed = false;
  private timer?: number;
  private document?: Document;
  private reduced?: MediaQueryList;
  private observer?: ResizeObserver;
  private mutations?: MutationObserver;
  private pointer?: { x: number; y: number };
  private lastScroll = -Infinity;
  private previous?: Selection;

  constructor(private readonly options: EngineOptions = {}) {
    const [min, max] = options.spawnInterval ?? [30000, 180000];
    this.limit = options.maxActiveEvents ?? 1;
    this.pointerRadius = options.pointerRadius ?? 0;
    if (!Number.isFinite(min) || !Number.isFinite(max) || min < 16 || max < min || max > 2147483647 ||
      !Number.isSafeInteger(this.limit) || this.limit < 1 ||
      !Number.isFinite(this.pointerRadius) || this.pointerRadius < 0 ||
      (options.layerIndex !== undefined && !Number.isSafeInteger(options.layerIndex))) {
      throw new RangeError('Invalid MicroMascot options');
    }
    this.interval = [min, max];
    this.random = options.random ?? Math.random;
  }

  get state() {
    return {
      status: this.destroyed ? 'destroyed' : this.paused ? 'paused' : this.running ? 'running' : 'stopped',
      active: [...this.active].map(event => ({ ...event.candidate.selection })),
      scheduled: this.timer !== undefined,
      mascots: this.mascots.size, behaviors: this.behaviors.size, habitats: this.habitats.size,
    } as const;
  }

  registerMascot(id: string, mascot: Mascot) {
    if (![mascot.width, mascot.height, mascot.scale ?? 1].every(value => Number.isFinite(value) && value > 0) ||
      !Number.isFinite(mascot.width * (mascot.scale ?? 1)) || !Number.isFinite(mascot.height * (mascot.scale ?? 1))) {
      throw new RangeError('Invalid mascot dimensions');
    }
    this.register(this.mascots, id, mascot);
  }

  registerBehavior(id: string, behavior: Behavior) {
    if (behavior.weight !== undefined && (!Number.isFinite(behavior.weight) || behavior.weight <= 0)) throw new RangeError('Invalid behavior weight');
    this.register(this.behaviors, id, behavior);
  }

  registerHabitat(habitat: Habitat) {
    if (!habitat.geometry && !['horizontal-path', 'button-hideout', 'heading', 'decorative-region'].includes(habitat.type)) {
      throw new Error('Custom habitat types require a geometry resolver');
    }
    this.register(this.habitats, habitat.id, { ...habitat, behaviors: [...new Set(habitat.behaviors)] });
  }

  unregisterMascot(id: string) { return this.unregister(this.mascots, 'mascot', id); }
  unregisterBehavior(id: string) { return this.unregister(this.behaviors, 'behavior', id); }
  unregisterHabitat(id: string) { return this.unregister(this.habitats, 'habitat', id); }

  start() {
    if (this.destroyed || this.running) return;
    this.attach();
    this.running = true;
    this.paused = false;
    this.schedule();
  }

  stop() {
    this.running = false;
    this.paused = false;
    this.clearTimer();
    this.cancelAll('stopped');
    this.detach();
  }

  pause() {
    if (this.destroyed || this.paused) return;
    this.paused = true;
    this.clearTimer();
    this.cancelAll('paused');
    this.detach();
  }

  resume() {
    if (this.destroyed || !this.paused) return;
    this.paused = false;
    if (this.running) { this.attach(); this.schedule(); }
  }

  destroy() {
    if (this.destroyed) return;
    this.stop();
    this.destroyed = true;
    this.mascots.clear();
    this.behaviors.clear();
    this.habitats.clear();
  }

  cancelAll(reason = 'cancelled') {
    for (const event of [...this.active]) event.finish({ status: 'cancelled', reason });
  }

  trigger(request: EventRequest = {}): EventHandle | undefined {
    if (this.destroyed || this.paused || this.active.size >= this.limit) return;
    this.attach();
    try {
      if (!this.eligibleEnvironment()) return;
      const candidates = this.candidates(request);
      if (!candidates.length) return;
      const distinct = this.previous ? candidates.filter(({ selection }) =>
        selection.habitat !== this.previous!.habitat && selection.behavior !== this.previous!.behavior) : [];
      const nonidentical = this.previous ? candidates.filter(({ selection }) =>
        selection.habitat !== this.previous!.habitat || selection.behavior !== this.previous!.behavior) : [];
      const pool = distinct.length ? distinct : nonidentical.length ? nonidentical : candidates;
      const maximum = pool.reduce((max, candidate) => Math.max(max, candidate.behavior.weight ?? 1), 0);
      let ticket = this.sample() * pool.reduce((total, candidate) => total + (candidate.behavior.weight ?? 1) / maximum, 0);
      const selected = pool.find(candidate => (ticket -= (candidate.behavior.weight ?? 1) / maximum) < 0) ?? pool.at(-1)!;
      return this.execute(selected);
    } catch (error) {
      this.report(error);
    } finally {
      if (!this.running && !this.active.size) this.detach();
    }
  }

  private register<T>(map: Map<string, T>, id: string, value: T) {
    if (this.destroyed) throw new Error('MicroMascot engine was destroyed');
    if (!id.trim() || map.has(id)) throw new Error('Missing or duplicate registration ID');
    map.set(id, value);
  }

  private unregister<T>(map: Map<string, T>, kind: keyof Selection, id: string) {
    const removed = map.delete(id);
    if (removed) for (const event of [...this.active]) {
      if (event.candidate.selection[kind] === id) event.finish({ status: 'cancelled', reason: kind + '-removed' });
    }
    return removed;
  }

  private candidates(request: EventRequest) {
    const result: Candidate[] = [];
    for (const [habitatId, habitat] of this.habitats) {
      if ((request.habitat && request.habitat !== habitatId) ||
        [...this.active].some(event => event.candidate.habitat.element === habitat.element)) continue;
      for (const [mascotId, mascot] of this.mascots) {
        if (request.mascot && request.mascot !== mascotId) continue;
        const scale = mascot.scale ?? 1;
        const size = { width: mascot.width * scale, height: mascot.height * scale };
        const bounds = resolveHabitat(habitat, size, this.document!);
        if (!bounds || this.isNear(bounds, habitat)) continue;
        for (const behaviorId of habitat.behaviors) {
          if (request.behavior && request.behavior !== behaviorId) continue;
          const behavior = this.behaviors.get(behaviorId);
          const selection = Object.freeze({ habitat: habitatId, mascot: mascotId, behavior: behaviorId });
          if (!behavior || (behavior.habitats && !behavior.habitats.includes(habitat.type)) ||
            behavior.requires?.some(pose => !mascot.poses || !Object.hasOwn(mascot.poses, pose)) ||
            behavior.eligible?.({ selection, habitat, mascot }) === false) continue;
          result.push({ selection, habitat, mascot, behavior, bounds, size });
        }
      }
    }
    return result;
  }

  private execute(candidate: Candidate): EventHandle {
    const { bounds, size, mascot, selection, behavior } = candidate;
    const controller = new AbortController();
    const rendering = renderEvent(this.document!, bounds, size, mascot, selection, controller.signal, this.options.layerIndex ?? 2);
    let resolve!: (outcome: EventOutcome) => void;
    const finished = new Promise<EventOutcome>(done => { resolve = done; });
    const event: Active = {
      candidate, layer: rendering.layer,
      finish: outcome => {
        if (!this.active.delete(event)) return;
        controller.abort();
        rendering.dispose();
        this.observer?.unobserve(candidate.habitat.element);
        resolve(outcome);
        if (!this.active.size) {
          this.stopObservers();
          if (!this.running || this.paused) this.detach();
        }
      },
    };
    this.active.add(event);
    this.previous = selection;
    this.observe(event);
    void Promise.resolve().then(() => {
      controller.signal.throwIfAborted();
      return behavior.run(rendering.context);
    }).then(() => event.finish({ status: 'completed' }), error => {
      if (controller.signal.aborted) return;
      event.finish({ status: 'error', error });
      this.report(error);
    });
    return { selection, finished, cancel: () => event.finish({ status: 'cancelled', reason: 'cancelled' }) };
  }

  private sample() {
    const value = this.random();
    return Number.isFinite(value) ? Math.min(Math.max(0, value), 1 - Number.EPSILON) : 0;
  }

  private schedule() {
    this.clearTimer();
    if (!this.running || this.paused || !this.document || this.document.hidden ||
      (this.options.respectReducedMotion !== false && this.reduced?.matches)) return;
    const [min, max] = this.interval;
    this.timer = this.document.defaultView!.setTimeout(() => {
      this.timer = undefined;
      if (Date.now() - this.lastScroll >= 180) this.trigger();
      this.schedule();
    }, min + this.sample() * (max - min));
  }

  private clearTimer() {
    if (this.timer !== undefined) this.document?.defaultView?.clearTimeout(this.timer);
    this.timer = undefined;
  }

  private attach() {
    if (this.document) return;
    const document = this.options.document ?? globalThis.document;
    if (!document?.body || !document.defaultView) throw new Error('MicroMascot requires a mounted browser document');
    this.document = document;
    const view = document.defaultView;
    this.reduced = view.matchMedia('(prefers-reduced-motion: reduce)');
    this.reduced.addEventListener('change', this.environmentChanged);
    document.addEventListener('visibilitychange', this.environmentChanged);
    document.addEventListener('scroll', this.scrolled, { capture: true, passive: true });
    document.addEventListener('focusin', this.revalidate);
    view.addEventListener('resize', this.revalidate);
    view.visualViewport?.addEventListener('resize', this.revalidate);
    view.visualViewport?.addEventListener('scroll', this.scrolled, { passive: true });
    if (this.pointerRadius) {
      view.addEventListener('pointermove', this.pointerMoved, { passive: true });
      view.addEventListener('pointerout', this.pointerLeft);
    }
  }

  private detach() {
    const document = this.document;
    const view = document?.defaultView;
    if (!document || !view) return;
    document.removeEventListener('visibilitychange', this.environmentChanged);
    document.removeEventListener('scroll', this.scrolled, true);
    document.removeEventListener('focusin', this.revalidate);
    view.removeEventListener('resize', this.revalidate);
    view.visualViewport?.removeEventListener('resize', this.revalidate);
    view.visualViewport?.removeEventListener('scroll', this.scrolled);
    if (this.pointerRadius) {
      view.removeEventListener('pointermove', this.pointerMoved);
      view.removeEventListener('pointerout', this.pointerLeft);
    }
    this.reduced?.removeEventListener('change', this.environmentChanged);
    this.stopObservers();
    this.reduced = undefined;
    this.document = undefined;
    this.pointer = undefined;
  }

  private eligibleEnvironment() {
    return this.document && !this.document.hidden && (this.options.respectReducedMotion === false || !this.reduced?.matches);
  }

  private environmentChanged = () => {
    if (!this.eligibleEnvironment()) this.cancelAll('environment');
    this.schedule();
  };

  private scrolled = () => {
    this.lastScroll = Date.now();
    this.cancelAll('scroll');
  };

  private revalidate = () => {
    for (const event of [...this.active]) {
      const { habitat, size, bounds } = event.candidate;
      try {
        if (!unchanged(resolveHabitat(habitat, size, this.document!), bounds)) {
          event.finish({ status: 'cancelled', reason: 'geometry' });
        }
      } catch (error) {
        event.finish({ status: 'error', error });
        this.report(error);
      }
    }
  };

  private observe(event: Active) {
    const view = this.document!.defaultView!;
    if (view.ResizeObserver) {
      this.observer ??= new view.ResizeObserver(this.revalidate);
      this.observer.observe(event.candidate.habitat.element);
    }
    if (!this.mutations) {
      this.mutations = new view.MutationObserver(records => {
        if (records.some(record => ![...this.active].some(active => active.layer.contains(record.target)))) this.revalidate();
      });
      this.mutations.observe(this.document!.documentElement, {
        subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'],
      });
    }
  }

  private stopObservers() {
    this.observer?.disconnect();
    this.mutations?.disconnect();
    this.observer = undefined;
    this.mutations = undefined;
  }

  private isNear(bounds: Bounds, habitat: Habitat) {
    if (!this.pointer || habitat.onPointerNear === 'ignore') return false;
    const dx = Math.max(bounds.left - this.pointer.x, this.pointer.x - bounds.left - bounds.width, 0);
    const dy = Math.max(bounds.top - this.pointer.y, this.pointer.y - bounds.top - bounds.height, 0);
    return Math.hypot(dx, dy) <= this.pointerRadius;
  }

  private pointerMoved = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    this.pointer = { x: event.clientX, y: event.clientY };
    for (const active of [...this.active]) {
      if (this.isNear(active.candidate.bounds, active.candidate.habitat)) {
        active.finish({ status: 'cancelled', reason: 'pointer' });
      }
    }
  };

  private pointerLeft = (event: PointerEvent) => {
    if (!event.relatedTarget) this.pointer = undefined;
  };

  private report(error: unknown) {
    try { this.options.onError?.(error); } catch { /* Reporting cannot interrupt cleanup. */ }
  }
}
