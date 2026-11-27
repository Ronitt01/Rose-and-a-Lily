import { gsap } from 'gsap';
import { splitChars } from './story';

/** Drives the loading veil's progress line and counter; returns a setter taking a 0–1 ratio. */
export function createLoadProgress(loader: HTMLElement) {
  const fill = loader.querySelector<HTMLElement>('[data-loader-fill]')!;
  const count = loader.querySelector<HTMLElement>('[data-loader-count]')!;
  const bar = loader.querySelector<HTMLElement>('[role="progressbar"]')!;
  const shown = { value: 0 };
  return (ratio: number) =>
    gsap.to(shown, {
      value: ratio * 100,
      duration: 0.5,
      ease: 'power2.out',
      overwrite: true,
      onUpdate: () => {
        const percent = Math.round(shown.value);
        fill.style.transform = `scaleX(${shown.value / 100})`;
        count.textContent = String(percent).padStart(3, '0');
        bar.setAttribute('aria-valuenow', String(percent));
      },
    });
}

/** Hides the loading veil and plays the hero's entrance as the veil lifts. */
export function revealHero(loader: HTMLElement, hero: HTMLElement, cue: HTMLElement, reduced: boolean) {
  const q = (selector: string) => hero.querySelector(selector);
  const tl = gsap.timeline({ onComplete: () => loader.remove() });

  if (reduced) {
    return tl.to(loader, { autoAlpha: 0, duration: 0.4 }).from([hero, cue], { autoAlpha: 0, duration: 0.6 }, 0.2);
  }

  const { chars } = splitChars(q('.hero__title')!);
  return tl
    .to(loader, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'expo.inOut' })
    .from(q('.eyebrow__rule'), { scaleX: 0, duration: 1.4, ease: 'expo.out' }, 0.55)
    .from(q('.eyebrow__text'), { autoAlpha: 0, letterSpacing: '0.7em', duration: 1.8, ease: 'expo.out' }, 0.6)
    .from(chars, { yPercent: 120, duration: 1.5, ease: 'expo.out', stagger: 0.03 }, 0.7)
    .from(q('.hero__tagline'), { autoAlpha: 0, y: 18, filter: 'blur(8px)', duration: 1.4, ease: 'expo.out' }, 1.3)
    .from(cue.firstElementChild, { autoAlpha: 0, y: 10, duration: 1.2, ease: 'expo.out' }, 1.7);
}
