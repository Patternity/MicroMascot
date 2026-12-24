import type { Bounds, GeometryResolver, Habitat, MascotSize } from './types.js';

export const horizontalPath: GeometryResolver = (anchor, size) => ({
  left: anchor.left, top: anchor.top - size.height, width: anchor.width, height: size.height + 1,
});

export const buttonHideout: GeometryResolver = (anchor, size) => ({
  left: anchor.right, top: anchor.top + (anchor.height - size.height) / 2,
  width: Math.ceil(size.width * 1.35), height: size.height + 1,
});

export const headingEdge: GeometryResolver = (anchor, size) => ({
  left: anchor.left, top: anchor.top - size.height * 1.5 - 2,
  width: anchor.width, height: size.height * 1.5,
});

export const decorativeRegion: GeometryResolver = anchor => ({
  left: anchor.left, top: anchor.top, width: anchor.width, height: anchor.height,
});

export const habitatGeometry: Readonly<Record<string, GeometryResolver>> = Object.freeze({
  'horizontal-path': horizontalPath,
  'button-hideout': buttonHideout,
  heading: headingEdge,
  'decorative-region': decorativeRegion,
});

/**
 * Viewport bounds of a habitat's area for a mascot of the given size, or undefined when it cannot host one.
 * With `withinViewport` false the area may extend past the viewport edges: an event that follows page
 * scrolling is revalidated this way.
 */
export function resolveHabitat(habitat: Habitat, size: MascotSize, document: Document, withinViewport = true): Bounds | undefined {
  const view = document.defaultView;
  const { element } = habitat;
  if (!view || element.ownerDocument !== document || !element.isConnected ||
    (habitat.avoidFocus !== false && document.activeElement && element.contains(document.activeElement))) return;
  const anchor = element.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.clientHeight;
  if (anchor.width <= 0 || anchor.height <= 0) return;
  if (withinViewport && (anchor.right <= 0 || anchor.left >= width || anchor.bottom <= 0 || anchor.top >= height)) return;
  if (typeof element.checkVisibility === 'function') {
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
  } else {
    for (let ancestor: Element | null = element; ancestor; ancestor = ancestor.parentElement) {
      const style = view.getComputedStyle(ancestor);
      if (style.display === 'none' || style.visibility !== 'visible' || style.opacity === '0') return;
    }
  }

  for (let ancestor = element.parentElement; ancestor && ancestor !== document.documentElement; ancestor = ancestor.parentElement) {
    const style = view.getComputedStyle(ancestor);
    if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
    const clip = ancestor.getBoundingClientRect();
    if ((style.overflowX !== 'visible' && (anchor.right <= clip.left || anchor.left >= clip.right)) ||
      (style.overflowY !== 'visible' && (anchor.bottom <= clip.top || anchor.top >= clip.bottom))) return;
  }

  const resolver = habitat.geometry ?? (Object.hasOwn(habitatGeometry, habitat.type) ? habitatGeometry[habitat.type] : undefined);
  const area = resolver?.(anchor, size);
  if (!area || !Object.values(area).every(Number.isFinite) || area.width < size.width || area.height < size.height) return;
  if (withinViewport && (area.left < 0 || area.top < 0 || area.left + area.width > width || area.top + area.height > height)) return;
  return area;
}

export function unchanged(a: Bounds | undefined, b: Bounds) {
  return a && Math.abs(a.left - b.left) < .5 && Math.abs(a.top - b.top) < .5 &&
    Math.abs(a.width - b.width) < .5 && Math.abs(a.height - b.height) < .5;
}
