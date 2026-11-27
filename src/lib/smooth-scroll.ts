import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export type ScrollTo = (y: number, onComplete?: () => void) => void;

export interface SmoothScroll {
  scrollTo: ScrollTo;
  lock(): void;
  unlock(): void;
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Lenis-driven smooth scrolling kept in lockstep with ScrollTrigger; plain native scrolling when `smooth` is false. */
export function createSmoothScroll(smooth: boolean): SmoothScroll {
  const root = document.documentElement;

  if (!smooth) {
    return {
      scrollTo: (y, onComplete) => {
        window.scrollTo({ top: y, behavior: 'instant' });
        onComplete?.();
      },
      lock: () => root.classList.add('is-locked'),
      unlock: () => root.classList.remove('is-locked'),
    };
  }

  const lenis = new Lenis({ autoRaf: false, anchors: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  return {
    scrollTo: (y, onComplete) => {
      // longer journeys take longer, so the film visibly rewinds or fast-forwards
      const screens = Math.abs(y - window.scrollY) / window.innerHeight;
      lenis.scrollTo(y, { duration: gsap.utils.clamp(1.2, 3.4, 0.9 + screens * 0.28), easing: easeInOutCubic, onComplete: () => onComplete?.() });
    },
    lock: () => {
      root.classList.add('is-locked');
      lenis.stop();
    },
    unlock: () => {
      root.classList.remove('is-locked');
      lenis.start();
    },
  };
}
