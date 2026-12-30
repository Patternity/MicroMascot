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
  /**
   * How do guests cross the left and right ends of the stage?
   * `'fade'` lets them melt into the page.
   * `'clip'` cuts clean, as behind a wall.
   * Paths and headings fade by default. The others clip them all.
   * An end at the edge of the window always clips.
   */
  ends?: 'fade' | 'clip';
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
   * Name a registered exit or let chance decide
   * which eligible way to leave we’ll take.
   * Await it, then return from `run`.
   * If none apply, the wait is done.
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
  /**
   * A reason like `'pointer'` when a visitor must go,
   * or `'behavior'` when the act itself ends the show.
   */
  readonly reason: string;
  readonly signal: AbortSignal;
  readonly size: MascotSize;
  /**
   * A wrapper where the last step ends.
   * Animate its transform, opacity, filter or clip-path
   * as the actor shrinks or fades or bends.
   */
  readonly actor: HTMLElement;
  /** An empty box above the guest, the same in size. Here scattered drops and sparks can rise. */
  readonly stage: HTMLElement;
  /** Beyond the bounds, how far may sparks stray? This many CSS pixels while exits play. */
  readonly margin: number;
  /** The engine’s `random` guides each spray. Replay its draws, the drops fall the same way. */
  random(): number;
  pose(name: string): void;
  animate(target: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions): Promise<void>;
  wait(ms: number): Promise<void>;
}
export interface Exit {
  weight?: number;
  eligible?(context: { selection: Selection; reason: string }): boolean;
  /**
   * Leave the guest completely out of sight.
   * The engine clears the layer when you finish the flight
   * or `maxExitDuration` calls time, whichever comes first.
   */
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
   * On scroll, `'cancel'` ends the show by default.
   * With `'follow'`, the layer rides the page.
   * A nested scroll can bring the act to a halt
   * if the perch slips out from under the stage.
   */
  scroll?: 'cancel' | 'follow';
  /** Which cancellation reasons give a registered exit its cue before the guest slips out of view? */
  exitOn?: readonly string[];
  /** From cue to curtain, how long may we stay? By default, 1500 ms to slip away. */
  maxExitDuration?: number;
  /**
   * Off by default. When on, right-click or long-press a guest
   * for a small menu with one link, `Get your own Ebik`.
   * Guests hold still beneath the pointer, not run away in fright,
   * unless a habitat sets `onPointerNear: 'cancel'`.
   * Pass `label` to put the link in your own words.
   */
  attribution?: boolean | { label?: string };
  onError?(error: unknown): void;
}
