import { gsap } from 'gsap';
import type { ScrollTo } from '../lib/smooth-scroll';
import { splitChars } from '../story/story';

/** The closing section: its reveal, and "Explore again", which rewinds the film to the first frame. */
export function bindFinale(section: HTMLElement, scrollTo: ScrollTo, reduced: boolean) {
  const q = (selector: string) => section.querySelector<HTMLElement>(selector)!;

  q('[data-restart]').addEventListener('click', () =>
    scrollTo(0, () => document.querySelector<HTMLElement>('.hero__title')?.focus({ preventScroll: true })),
  );

  if (reduced) return;

  const { chars } = splitChars(q('.finale__title'));
  gsap
    .timeline({
      defaults: { ease: 'expo.out' },
      scrollTrigger: { trigger: section, start: 'top 62%', toggleActions: 'play none none reverse' },
    })
    .from(q('.finale__rule'), { scaleY: 0, duration: 1.2 })
    .from(chars, { yPercent: 120, duration: 1.3, stagger: 0.022 }, 0.15)
    .from(q('.finale__line'), { autoAlpha: 0, y: 16, filter: 'blur(6px)', duration: 1.2 }, 0.6)
    .from([q('.finale__actions'), q('.footer')], { autoAlpha: 0, y: 12, duration: 1, stagger: 0.15 }, 0.85);
}
