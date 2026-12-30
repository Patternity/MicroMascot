import type { BehaviorContext, Bounds, ExitContext, Mascot, MascotSize, Point, Selection } from './types.js';

export interface RenderOptions {
  layerIndex: number;
  /** Use document coordinates to set the stage. The layer travels with the page. */
  follow: boolean;
  /** Fade the guest at the ends of the stage, not cut it at an unseen wall. */
  fade: boolean;
  /** `BehaviorContext.exit` calls here when it’s time to disappear. */
  exit(name?: string): Promise<void>;
}

export type Rendering = ReturnType<typeof renderEvent>;

export function renderEvent(
  document: Document, bounds: Bounds, size: MascotSize, mascot: Mascot, selection: Selection,
  signal: AbortSignal, options: RenderOptions,
) {
  const view = document.defaultView!;
  const layer = document.createElement('div');
  layer.dataset.microMascotLayer = selection.habitat;
  layer.setAttribute('aria-hidden', 'true');
  layer.inert = true;
  Object.assign(layer.style, {
    position: options.follow ? 'absolute' : 'fixed', pointerEvents: 'none', overflow: 'hidden', contain: 'strict',
    zIndex: String(options.layerIndex), width: bounds.width + 'px', height: bounds.height + 'px',
    left: bounds.left + (options.follow ? view.scrollX : 0) + 'px', top: bounds.top + (options.follow ? view.scrollY : 0) + 'px',
  });

  // An end in open space fades step by step.
  // At the window’s edge, a clean cut is kept.
  if (options.fade) {
    const length = Math.min(size.width, bounds.width / 4);
    const left = bounds.left > 1 ? length : 0;
    const right = bounds.left + bounds.width < document.documentElement.clientWidth - 1 ? length : 0;
    if (left || right) {
      layer.style.maskImage = `linear-gradient(to right, transparent, #000 ${left}px, #000 calc(100% - ${right}px), transparent)`;
    }
  }

  // The layer clips, the mover goes.
  // The actor takes the final bow.
  // The figure turns and holds a pose.
  const mover = document.createElement('div');
  const actor = document.createElement('div');
  const figure = mascot.render(document);
  if (figure.namespaceURI !== 'http://www.w3.org/2000/svg' || figure.localName !== 'svg' || figure.isConnected) {
    throw new TypeError('Mascot render must return a fresh SVG root');
  }
  Object.assign(mover.style, {
    position: 'absolute', left: '0', top: '0', width: size.width + 'px', height: size.height + 'px',
    visibility: 'hidden', pointerEvents: 'none',
  });
  Object.assign(actor.style, { position: 'absolute', inset: '0', transformOrigin: '50% 100%' });
  figure.setAttribute('focusable', 'false');
  figure.setAttribute('aria-hidden', 'true');
  Object.assign(figure.style, { display: 'block', width: '100%', height: '100%', pointerEvents: 'none' });
  actor.append(figure);
  mover.append(actor);
  layer.append(mover);

  const moves = new Set<Animation>();
  const effects = new Set<Animation>();
  const timers = new Map<number, (reason: unknown) => void>();
  let currentPose: Animation | undefined;
  const transform = ({ x, y }: Point) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new TypeError('Invalid motion point');
    return `translate(${x}px, ${y}px)`;
  };

  function show(facing?: 'left' | 'right') {
    signal.throwIfAborted();
    figure.style.scale = facing && facing !== (mascot.facing ?? 'right') ? '-1 1' : '1 1';
    mover.style.visibility = 'visible';
  }

  function playPose(name: string) {
    currentPose?.cancel();
    const pose = mascot.poses && Object.hasOwn(mascot.poses, name) ? mascot.poses[name] : undefined;
    if (!pose) return;
    const target = pose.selector ? figure.querySelector(pose.selector) : figure;
    if (!target) return;
    const animation = target.animate(pose.keyframes, pose.timing);
    currentPose = animation;
    effects.add(animation);
    void animation.finished.then(() => effects.delete(animation), () => effects.delete(animation));
  }

  function delay(ms: number, owner: AbortSignal) {
    owner.throwIfAborted();
    if (!Number.isFinite(ms) || ms < 0) throw new RangeError('Invalid wait duration');
    return new Promise<void>((resolve, reject) => {
      const timer = view.setTimeout(() => { timers.delete(timer); resolve(); }, ms);
      timers.set(timer, reject);
    });
  }

  function rejectTimers(reason: unknown) {
    for (const [timer, reject] of timers) {
      view.clearTimeout(timer);
      reject(reason);
    }
    timers.clear();
  }

  const context: BehaviorContext = {
    selection, signal, size: Object.freeze({ ...size }), area: Object.freeze({ width: bounds.width, height: bounds.height }),
    place(point, facing) {
      show(facing);
      mover.style.transform = transform(point);
    },
    async move(points, { duration, easing = 'linear', facing }) {
      if (!points.length || !Number.isFinite(duration) || duration < 0) throw new RangeError('Invalid motion');
      show(facing);
      const frames = points.map(point => ({ transform: transform(point) }));
      mover.style.transform = frames.at(-1)!.transform;
      const animation = mover.animate(frames, { duration, easing });
      moves.add(animation);
      try { await animation.finished; }
      finally { animation.cancel(); moves.delete(animation); }
      signal.throwIfAborted();
    },
    pose(name) {
      signal.throwIfAborted();
      playPose(name);
    },
    wait(ms) {
      return delay(ms, signal);
    },
    exit(name) {
      signal.throwIfAborted();
      return options.exit(name);
    },
  };

  /** Where does the layer sit in view? Its viewport bounds, measured anew. */
  function currentBounds(): Bounds {
    const { left, top, width, height } = layer.getBoundingClientRect();
    return { left, top, width, height };
  }

  /** Freeze the step and hold the pose. Reject each wait as the curtains close. */
  function halt() {
    if (moves.size) {
      const frozen = view.getComputedStyle(mover).transform;
      for (const animation of moves) animation.cancel();
      moves.clear();
      mover.style.transform = frozen === 'none' ? '' : frozen;
    }
    rejectTimers(signal.reason ?? new DOMException('Activity finished', 'AbortError'));
  }

  /** Does this point touch the part of the guest on show? */
  function contains({ x, y }: Point) {
    if (mover.style.visibility !== 'visible') return false;
    return [mover, layer].every(element => {
      const box = element.getBoundingClientRect();
      return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    });
  }

  /** Is the guest on top at this point, or does a dialog hide it from sight? */
  function onTop({ x, y }: Point) {
    layer.inert = false;
    mover.style.pointerEvents = 'auto';
    const hit = document.elementFromPoint(x, y);
    mover.style.pointerEvents = 'none';
    layer.inert = true;
    return mover.contains(hit);
  }

  /** Hold the step while a pointer rests here. Let it go when the way is clear. */
  function hold(held: boolean) {
    for (const animation of moves) {
      if (held && animation.playState === 'running') animation.pause();
      else if (!held && animation.playState === 'paused') animation.play();
    }
  }

  /** Half or more within the frame? There’s room to play the exit game. */
  function visible() {
    if (mover.style.visibility !== 'visible') return false;
    const box = mover.getBoundingClientRect();
    const area = layer.getBoundingClientRect();
    const width = Math.min(box.right, area.right) - Math.max(box.left, area.left);
    const height = Math.min(box.bottom, area.bottom) - Math.max(box.top, area.top);
    return width > 0 && height > 0 && width * height >= box.width * box.height / 2;
  }

  function exitContext(exitSignal: AbortSignal, reason: string, random: () => number, margin: number): ExitContext {
    // Give the sparks a margin past the edge to fly.
    // The lines below stay put as they go by.
    Object.assign(layer.style, { maskImage: 'none', overflow: 'clip', overflowClipMargin: margin + 'px' });
    const stage = document.createElement('div');
    Object.assign(stage.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    mover.append(stage);
    return {
      selection, reason, signal: exitSignal, size: Object.freeze({ ...size }), actor, stage, margin, random,
      pose(name) {
        exitSignal.throwIfAborted();
        playPose(name);
      },
      async animate(target, keyframes, timing) {
        exitSignal.throwIfAborted();
        if (!layer.contains(target)) throw new TypeError('Exit animations must target the mascot or its stage');
        const animation = target.animate(keyframes, { fill: 'forwards', ...timing });
        effects.add(animation);
        try { await animation.finished; }
        finally { effects.delete(animation); }
        exitSignal.throwIfAborted();
      },
      wait(ms) {
        return delay(ms, exitSignal);
      },
    };
  }

  function hide() {
    mover.style.visibility = 'hidden';
  }

  function dispose() {
    layer.remove();
    for (const animation of [...moves, ...effects]) animation.cancel();
    moves.clear();
    effects.clear();
    rejectTimers(signal.reason ?? new DOMException('Activity finished', 'AbortError'));
  }

  document.body.append(layer);
  if (options.follow) {
    // If the body shifts the stage to start,
    // undo the offset keeping layer and perch apart.
    const placed = layer.getBoundingClientRect();
    if (Math.abs(placed.left - bounds.left) >= .5) layer.style.left = parseFloat(layer.style.left) + bounds.left - placed.left + 'px';
    if (Math.abs(placed.top - bounds.top) >= .5) layer.style.top = parseFloat(layer.style.top) + bounds.top - placed.top + 'px';
  }
  return { context, layer, currentBounds, halt, visible, contains, onTop, hold, exitContext, hide, dispose };
}
