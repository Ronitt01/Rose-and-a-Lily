import { gsap } from 'gsap';

/** A small dot with a trailing ring; the ring opens over links and buttons. Mouse only. */
export function createCursor(el: HTMLElement) {
  const dot = el.querySelector('.cursor__dot')!;
  const ring = el.querySelector('.cursor__ring')!;
  const dotX = gsap.quickTo(dot, 'x', { duration: 0.12, ease: 'power3' });
  const dotY = gsap.quickTo(dot, 'y', { duration: 0.12, ease: 'power3' });
  const ringX = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' });
  const ringY = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });

  document.documentElement.classList.add('has-cursor');

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      el.classList.add('is-visible');
      dotX(event.clientX);
      dotY(event.clientY);
      ringX(event.clientX);
      ringY(event.clientY);
    },
    { passive: true },
  );
  document.documentElement.addEventListener('mouseleave', () => el.classList.remove('is-visible'));
  document.addEventListener('pointerover', (event) => {
    el.classList.toggle('is-hover', !!(event.target as Element).closest('a, button'));
  });
}
