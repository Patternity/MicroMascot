const HOME = 'https://ebiks.day/#install';
const LABEL = 'Get your own Ebik';

/**
 * A small card opens where you pressed.
 * One link inside, and you know the rest.
 * Escape, a scroll, a press elsewhere
 * will close it. Returns the function that clears it from there.
 */
export function openAttribution(document: Document, x: number, y: number, label = LABEL): () => void {
  const view = document.defaultView!;
  const before = document.activeElement as HTMLElement | null;
  const menu = document.createElement('div');
  menu.dataset.microMascotMenu = '';
  menu.setAttribute('role', 'menu');
  Object.assign(menu.style, {
    position: 'fixed', left: '0', top: '0', zIndex: '2147483647', padding: '4px', boxSizing: 'border-box',
    maxWidth: '100vw', background: '#fffdf7', border: '2px solid #1e3028', borderRadius: '10px',
    boxShadow: '0 3px 0 #1e3028',
  });
  const link = document.createElement('a');
  link.setAttribute('role', 'menuitem');
  link.href = HOME;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = label;
  Object.assign(link.style, {
    display: 'block', padding: '8px 12px', borderRadius: '6px', color: '#1e3028',
    font: '600 15px/1.3 system-ui, sans-serif', textDecoration: 'none',
  });
  menu.append(link);
  document.body.append(menu);
  // Near an edge there’s little room.
  // Slide it back in before the bloom.
  const box = menu.getBoundingClientRect();
  menu.style.left = Math.max(0, Math.min(x, view.innerWidth - box.width)) + 'px';
  menu.style.top = Math.max(0, Math.min(y, view.innerHeight - box.height - 3)) + 'px';
  link.focus({ preventScroll: true });

  const listeners = new AbortController();
  const { signal } = listeners;
  const close = () => {
    if (signal.aborted) return;
    listeners.abort();
    const focused = menu.contains(document.activeElement);
    menu.remove();
    if (focused && before?.isConnected) before.focus({ preventScroll: true });
  };
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); }
    if (event.key === 'Escape' || event.key === 'Tab') close();
  }, { capture: true, signal });
  document.addEventListener('pointerdown', event => {
    if (!menu.contains(event.target as Node)) close();
  }, { capture: true, signal });
  document.addEventListener('scroll', close, { capture: true, passive: true, signal });
  view.addEventListener('resize', close, { signal });
  view.addEventListener('blur', close, { signal });
  // Let the link open first, then go.
  link.addEventListener('click', () => view.setTimeout(close), { signal });
  return close;
}
