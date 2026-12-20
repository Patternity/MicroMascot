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
}
export interface Behavior {
  habitats?: readonly HabitatType[];
  requires?: readonly string[];
  weight?: number;
  eligible?(context: { selection: Selection; habitat: Habitat; mascot: Mascot }): boolean;
  run(context: BehaviorContext): void | Promise<void>;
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
  onError?(error: unknown): void;
}
