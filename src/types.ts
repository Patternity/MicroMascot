export type HabitatType = 'horizontal-path' | 'button-hideout' | 'heading' | 'decorative-region' | (string & {});
export type Point = { x: number; y: number };
export type Bounds = { left: number; top: number; width: number; height: number };
export type MascotSize = { width: number; height: number };

export interface Pose {
  keyframes: Keyframe[];
  timing: KeyframeAnimationOptions;
  selector?: string;
}

export interface Mascot {
  width: number;
  height: number;
  scale?: number;
  facing?: 'left' | 'right';
  poses?: Readonly<Record<string, Pose>>;
  render(document: Document): SVGElement;
}

export type GeometryResolver = (anchor: DOMRectReadOnly, mascot: MascotSize) => Bounds | undefined;

export interface Habitat {
  id: string;
  element: Element;
  type: HabitatType;
  behaviors: readonly string[];
  geometry?: GeometryResolver;
  avoidFocus?: boolean;
  onPointerNear?: 'cancel' | 'ignore';
}

export interface EventRequest { mascot?: string; habitat?: string; behavior?: string }
export interface Selection { mascot: string; habitat: string; behavior: string }
export interface BehaviorContext {
  readonly selection: Selection;
  readonly signal: AbortSignal;
  readonly size: MascotSize;
  readonly area: Readonly<MascotSize>;
  place(point: Point, facing?: 'left' | 'right'): void;
  move(points: readonly Point[], options: { duration: number; easing?: string; facing?: 'left' | 'right' }): Promise<void>;
  pose(name: string): void;
  wait(ms: number): Promise<void>;
  /**
   * Ends the activity with a registered exit, chosen at random among the eligible ones unless a name is given.
   * Resolves when the mascot is gone; the behavior should return afterwards. Resolves at once when no exit applies.
   */
  exit(name?: string): Promise<void>;
}
export interface Behavior {
  habitats?: readonly HabitatType[];
  requires?: readonly string[];
  weight?: number;
  eligible?(context: { selection: Selection; habitat: Habitat; mascot: Mascot }): boolean;
  run(context: BehaviorContext): void | Promise<void>;
}

export interface ExitContext {
  readonly selection: Selection;
  /** Why the mascot leaves: a cancellation reason such as 'pointer', or 'behavior' when the behavior asked for it. */
  readonly reason: string;
  readonly signal: AbortSignal;
  readonly size: MascotSize;
  /** Wraps the mascot at its current position. Animate its transform, opacity, filter or clip-path. */
  readonly actor: HTMLElement;
  /** An empty box over the mascot, the same size, for short-lived decorative elements such as particles. */
  readonly stage: HTMLElement;
  /** How far, in CSS pixels, elements may be drawn outside the event's area while the exit runs. */
  readonly margin: number;
  /** The engine's random source, so that exits stay deterministic under an injected `random`. */
  random(): number;
  pose(name: string): void;
  animate(target: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions): Promise<void>;
  wait(ms: number): Promise<void>;
}
export interface Exit {
  weight?: number;
  eligible?(context: { selection: Selection; reason: string }): boolean;
  /** Must leave the mascot invisible. The engine removes the layer when it settles or after `maxExitDuration`. */
  run(context: ExitContext): void | Promise<void>;
}

export type EventOutcome = { status: 'completed' | 'cancelled'; reason?: string } | { status: 'error'; error: unknown };
export interface EventHandle {
  readonly selection: Selection;
  readonly finished: Promise<EventOutcome>;
  cancel(): void;
}

export interface EngineOptions {
  document?: Document;
  spawnInterval?: readonly [number, number];
  maxActiveEvents?: number;
  random?: () => number;
  respectReducedMotion?: boolean;
  pointerRadius?: number;
  layerIndex?: number;
  /**
   * What page scrolling does to active events. 'cancel' (default) ends them. 'follow' keeps each mascot attached
   * to its habitat while the document scrolls; scrolling inside a nested scroll container still ends the event.
   */
  scroll?: 'cancel' | 'follow';
  /** Cancellation reasons that play a registered exit instead of removing the mascot at once. */
  exitOn?: readonly string[];
  /** Upper bound for an exit in milliseconds. Default 1500. */
  maxExitDuration?: number;
  onError?(error: unknown): void;
}
