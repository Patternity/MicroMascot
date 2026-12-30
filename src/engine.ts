import { openAttribution } from './attribution.js';
import { resolveHabitat, unchanged } from './geometry.js';
import { renderEvent, type Rendering } from './motion.js';
import type {
  Behavior, Bounds, EngineOptions, EventHandle, EventOutcome, EventRequest, Exit, Habitat, Mascot, MascotSize, Selection,
} from './types.js';

type Candidate = {
  selection: Selection; habitat: Habitat; mascot: Mascot; behavior: Behavior; bounds: Bounds; size: MascotSize;
};

type Active = {
  candidate: Candidate; rendering: Rendering; exiting: boolean; exitController?: AbortController;
  finish(outcome: EventOutcome): void;
};

const DEFAULT_EXIT_ON = ['pointer', 'geometry', 'scroll', 'cancelled'];
// Stop, pause, or motion withdrawn?
// End at once, whatever’s in `exitOn`.
const IMMEDIATE = new Set(['stopped', 'paused', 'environment']);

export class MascotEngine {
  private readonly mascots = new Map<string, Mascot>();
  private readonly habitats = new Map<string, Habitat>();
  private readonly behaviors = new Map<string, Behavior>();
  private readonly exits = new Map<string, Exit>();
  private readonly active = new Set<Active>();
  private readonly interval: readonly [number, number];
  private readonly limit: number;
  private readonly random: () => number;
  private readonly pointerRadius: number;
  private readonly follow: boolean;
  private readonly exitOn: ReadonlySet<string>;
  private readonly maxExitDuration: number;
  private readonly attribution?: { label?: string };
  private closeMenu?: () => void;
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
  private scrollFrame?: number;
  private previous?: Selection;
  private previousExit?: string;

  constructor(private readonly options: EngineOptions = {}) {
    const [min, max] = options.spawnInterval ?? [30000, 180000];
    this.limit = options.maxActiveEvents ?? 1;
    this.pointerRadius = options.pointerRadius ?? 0;
    this.maxExitDuration = options.maxExitDuration ?? 1500;
    if (!Number.isFinite(min) || !Number.isFinite(max) || min < 16 || max < min || max > 2147483647 ||
      !Number.isSafeInteger(this.limit) || this.limit < 1 ||
      !Number.isFinite(this.pointerRadius) || this.pointerRadius < 0 ||
      (options.layerIndex !== undefined && !Number.isSafeInteger(options.layerIndex)) ||
      (options.scroll !== undefined && options.scroll !== 'cancel' && options.scroll !== 'follow') ||
      (options.exitOn !== undefined && (!Array.isArray(options.exitOn) || options.exitOn.some(reason => typeof reason !== 'string'))) ||
      (options.attribution !== undefined && typeof options.attribution !== 'boolean' &&
        (typeof options.attribution !== 'object' || options.attribution === null ||
          (options.attribution.label !== undefined && (typeof options.attribution.label !== 'string' || !options.attribution.label.trim())))) ||
      !Number.isFinite(this.maxExitDuration) || this.maxExitDuration < 0 || this.maxExitDuration > 2147483647) {
      throw new RangeError('Invalid MicroMascot options');
    }
    this.interval = [min, max];
    this.random = options.random ?? Math.random;
    this.follow = options.scroll === 'follow';
    this.attribution = options.attribution === true ? {} : options.attribution || undefined;
    this.exitOn = new Set(options.exitOn ?? DEFAULT_EXIT_ON);
  }

  get state() {
    return {
      status: this.destroyed ? 'destroyed' : this.paused ? 'paused' : this.running ? 'running' : 'stopped',
      active: [...this.active].map(event => ({ ...event.candidate.selection })),
      scheduled: this.timer !== undefined,
      mascots: this.mascots.size, behaviors: this.behaviors.size, habitats: this.habitats.size, exits: this.exits.size,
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

  registerExit(id: string, exit: Exit) {
    if (exit.weight !== undefined && (!Number.isFinite(exit.weight) || exit.weight <= 0)) throw new RangeError('Invalid exit weight');
    this.register(this.exits, id, exit);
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
  /** Let the current exit play. Strike its name from future shows. */
  unregisterExit(id: string) { return this.exits.delete(id); }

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
    this.closeMenu?.();
    this.cancelAll('stopped');
    this.detach();
  }

  pause() {
    if (this.destroyed || this.paused) return;
    this.paused = true;
    this.clearTimer();
    this.closeMenu?.();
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
    this.exits.clear();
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
      const selected = this.weighted(pool, candidate => candidate.behavior.weight);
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

  private weighted<T>(pool: readonly T[], weight: (item: T) => number | undefined) {
    const maximum = pool.reduce((max, item) => Math.max(max, weight(item) ?? 1), 0);
    let ticket = this.sample() * pool.reduce((total, item) => total + (weight(item) ?? 1) / maximum, 0);
    return pool.find(item => (ticket -= (weight(item) ?? 1) / maximum) < 0) ?? pool.at(-1)!;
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
    const { bounds, size, mascot, habitat, selection, behavior } = candidate;
    const controller = new AbortController();
    let resolve!: (outcome: EventOutcome) => void;
    const finished = new Promise<EventOutcome>(done => { resolve = done; });
    let event!: Active;
    const rendering = renderEvent(this.document!, bounds, size, mascot, selection, controller.signal, {
      layerIndex: this.options.layerIndex ?? 2,
      follow: this.follow,
      fade: (habitat.ends ?? (habitat.type === 'horizontal-path' || habitat.type === 'heading' ? 'fade' : 'clip')) === 'fade',
      exit: async name => {
        if (event.exiting) return;
        const exit = this.selectExit(event, 'behavior', name);
        if (!exit) return;
        event.exiting = true;
        event.rendering.halt();
        await this.playExit(event, 'behavior', exit);
      },
    });
    let pending: EventOutcome | undefined;
    const settle = (outcome: EventOutcome) => {
      if (!this.active.delete(event)) return;
      controller.abort();
      event.exitController?.abort();
      rendering.dispose();
      this.observer?.unobserve(candidate.habitat.element);
      resolve(outcome);
      if (!this.active.size) {
        this.stopObservers();
        if (!this.running || this.paused) this.detach();
      }
    };
    event = {
      candidate, rendering, exiting: false,
      finish: outcome => {
        if (!this.active.has(event)) return;
        const immediate = outcome.status !== 'cancelled' || IMMEDIATE.has(outcome.reason ?? '') ||
          (outcome.reason ?? '').endsWith('-removed');
        if (event.exiting) {
          // Once the last act’s under way, let later cancels wait.
          // A finished run or urgent stop can still bring down the gate.
          if (immediate) settle(pending ?? outcome);
          return;
        }
        const reason = outcome.status === 'cancelled' ? outcome.reason ?? 'cancelled' : '';
        const exit = !immediate && this.exitOn.has(reason) && this.selectExit(event, reason);
        if (exit) {
          pending = outcome;
          event.exiting = true;
          controller.abort();
          rendering.halt();
          void this.playExit(event, reason, exit).finally(() => settle(outcome));
          return;
        }
        settle(outcome);
      },
    };
    this.active.add(event);
    this.previous = selection;
    this.observe(event);
    void Promise.resolve().then(() => {
      controller.signal.throwIfAborted();
      return behavior.run(rendering.context);
    }).then(() => {
      if (!controller.signal.aborted) event.finish({ status: 'completed' });
    }, error => {
      if (controller.signal.aborted) return;
      event.finish({ status: 'error', error });
      this.report(error);
    });
    return { selection, finished, cancel: () => event.finish({ status: 'cancelled', reason: 'cancelled' }) };
  }

  private selectExit(event: Active, reason: string, name?: string): Exit | undefined {
    if (!this.exits.size || !this.eligibleEnvironment() || !event.rendering.visible()) return;
    const { selection } = event.candidate;
    try {
      const eligible = [...this.exits].filter(([id, exit]) =>
        (name === undefined || name === id) && exit.eligible?.({ selection, reason }) !== false);
      if (!eligible.length) return;
      const fresh = eligible.filter(([id]) => id !== this.previousExit);
      const [id, exit] = this.weighted(fresh.length ? fresh : eligible, ([, item]) => item.weight);
      this.previousExit = id;
      return exit;
    } catch (error) {
      this.report(error);
    }
  }

  private async playExit(event: Active, reason: string, exit: Exit) {
    if (!this.active.has(event)) return;
    const { size } = event.candidate;
    const controller = new AbortController();
    event.exitController = controller;
    const view = this.document!.defaultView!;
    const margin = Math.ceil(Math.max(size.width, size.height) * 1.5);
    try {
      const context = event.rendering.exitContext(controller.signal, reason, () => this.sample(), margin);
      const deadline = new Promise<void>(done => {
        const timer = view.setTimeout(done, this.maxExitDuration);
        controller.signal.addEventListener('abort', () => {
          view.clearTimeout(timer);
          done();
        }, { once: true });
      });
      await Promise.race([Promise.resolve().then(() => exit.run(context)), deadline]);
    } catch (error) {
      if (!controller.signal.aborted) this.report(error);
    } finally {
      controller.abort();
      event.rendering.hide();
    }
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
    if (this.attribution) document.addEventListener('contextmenu', this.menuRequested);
    if (this.pointerRadius || this.attribution) {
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
    document.removeEventListener('contextmenu', this.menuRequested);
    if (this.pointerRadius || this.attribution) {
      view.removeEventListener('pointermove', this.pointerMoved);
      view.removeEventListener('pointerout', this.pointerLeft);
    }
    this.reduced?.removeEventListener('change', this.environmentChanged);
    if (this.scrollFrame !== undefined) view.cancelAnimationFrame(this.scrollFrame);
    this.scrollFrame = undefined;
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

  private scrolled = (event: Event) => {
    this.lastScroll = Date.now();
    if (!this.follow) {
      this.cancelAll('scroll');
      return;
    }
    // The layer rides the page. A scroll inside
    // a nested box can take the perch along for its own ride.
    const document = this.document;
    const target = event.target;
    if (target === document || target === document?.documentElement || target === document?.body ||
      target === document?.defaultView?.visualViewport) {
      // Fixed or sticky, a perch may stay
      // while its layer moves away. Check once a frame.
      if (this.scrollFrame === undefined && document?.defaultView && this.active.size) {
        this.scrollFrame = document.defaultView.requestAnimationFrame(() => {
          this.scrollFrame = undefined;
          if (this.document) this.check('scroll');
        });
      }
      return;
    }
    this.check('scroll');
  };

  private revalidate = () => this.check('geometry');

  private check(reason: string) {
    for (const event of [...this.active]) {
      if (event.exiting) continue;
      const { habitat, size } = event.candidate;
      try {
        if (!unchanged(resolveHabitat(habitat, size, this.document!, !this.follow), event.rendering.currentBounds())) {
          event.finish({ status: 'cancelled', reason });
        }
      } catch (error) {
        event.finish({ status: 'error', error });
        this.report(error);
      }
    }
  }

  private observe(event: Active) {
    const view = this.document!.defaultView!;
    if (view.ResizeObserver) {
      this.observer ??= new view.ResizeObserver(this.revalidate);
      this.observer.observe(event.candidate.habitat.element);
    }
    if (!this.mutations) {
      this.mutations = new view.MutationObserver(records => {
        if (records.some(record => ![...this.active].some(active => active.rendering.layer.contains(record.target)))) this.revalidate();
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
    // With attribution, guests stay near
    // unless their habitat says to clear.
    if (!this.pointer || !this.pointerRadius || habitat.onPointerNear === 'ignore' ||
      (this.attribution && habitat.onPointerNear !== 'cancel')) return false;
    const dx = Math.max(bounds.left - this.pointer.x, this.pointer.x - bounds.left - bounds.width, 0);
    const dy = Math.max(bounds.top - this.pointer.y, this.pointer.y - bounds.top - bounds.height, 0);
    return Math.hypot(dx, dy) <= this.pointerRadius;
  }

  private pointerMoved = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    this.pointer = { x: event.clientX, y: event.clientY };
    for (const active of [...this.active]) {
      if (!active.exiting && this.isNear(active.rendering.currentBounds(), active.candidate.habitat)) {
        active.finish({ status: 'cancelled', reason: 'pointer' });
      } else if (this.attribution && !active.exiting) {
        active.rendering.hold(active.rendering.contains(this.pointer));
      }
    }
  };

  private pointerLeft = (event: PointerEvent) => {
    if (event.relatedTarget) return;
    this.pointer = undefined;
    if (this.attribution) for (const active of this.active) active.rendering.hold(false);
  };

  // The browser’s own menu stays, except
  // right where a guest has paused or stepped.
  // A page with its own menu has first say,
  // and Shift will show the browser’s anyway.
  private menuRequested = (event: MouseEvent) => {
    const touch = (event as PointerEvent).pointerType === 'touch';
    if (event.defaultPrevented || event.shiftKey || (event.button !== 2 && !touch)) return;
    const point = { x: event.clientX, y: event.clientY };
    if (![...this.active].some(active => !active.exiting && active.rendering.contains(point) && active.rendering.onTop(point))) return;
    event.preventDefault();
    this.closeMenu?.();
    this.closeMenu = openAttribution(this.document!, point.x, point.y, this.attribution?.label);
  };

  private report(error: unknown) {
    try { this.options.onError?.(error); } catch { /* If the handler trips, cleanup never skips. */ }
  }
}
