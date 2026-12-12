import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

/** Default length of a film in seconds. The whole story timeline is laid out on the film's clock. */
export const FILM_SECONDS = 10;
/** Film second at which the dark rose garden gives way to the ivory lily world. */
export const LIGHT_FROM = 3.6;

export interface Chapter {
  id: string;
  el: HTMLElement;
  /** Film seconds during which the chapter is on screen (from its data-in / data-out). */
  in: number;
  /** null: the chapter stays on screen until the end of the story (a closing composition). */
  out: number | null;
}

export interface Story {
  chapters: Chapter[];
  trigger: ScrollTrigger;
  /** Seconds of story timeline: the film plus any closing hold on its last frame. */
  length: number;
  /** Page scroll position at which the story timeline reaches `seconds`. */
  yAt(seconds: number): number;
}

interface StoryOptions {
  section: HTMLElement;
  reduced: boolean;
  /** Seconds the story keeps scrolling after the film ends, holding its last frame. */
  tail?: number;
  /** Length of this page's film in seconds (default FILM_SECONDS). */
  filmSeconds?: number;
  /** filmProgress (0–1) drives the video; scrollProgress (0–1) covers the whole story including the tail. */
  onProgress(filmProgress: number, scrollProgress: number): void;
}

export const splitChars = (el: Element) =>
  SplitText.create(el, { type: 'words,chars', mask: 'words', wordsClass: 'w', charsClass: 'c' });

/** Reads a tone ('dark' | 'light') from the design tokens so the timeline can tween between them. */
function tone(name: 'dark' | 'light') {
  const css = getComputedStyle(document.documentElement);
  const read = (token: string) => css.getPropertyValue(`--tone-${name}-${token}`).trim();
  return { '--ink': read('ink'), '--ink-soft': read('soft'), '--accent': read('accent'), '--scrim': read('scrim') };
}

function addChapter(tl: gsap.core.Timeline, { el, in: tIn, out }: Chapter, reduced: boolean, end: number) {
  const tOut = out ?? end;
  const inner = el.querySelector('.chapter__inner')!;
  tl.fromTo(inner, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, tIn);

  if (reduced) {
    if (out !== null) tl.to(inner, { autoAlpha: 0, duration: 0.3 }, tOut - 0.3);
    return;
  }

  const rule = el.querySelector('.eyebrow__rule');
  const label = el.querySelector('.eyebrow__text');
  const body = el.querySelector<HTMLElement>('.chapter__body');
  const title = el.querySelector('.chapter__title')!;
  const { chars } = splitChars(title);
  const drift = () => window.innerHeight * 0.035;
  // a staggered fromTo only pre-renders its first target, so hide every character up front
  gsap.set(chars, { yPercent: 118, rotate: 5 });
  // parts marked data-at (film seconds) arrive on their own beat: a later title line rises, anything else fades up
  const beat = (c: Element) => c.closest('[data-at]');
  for (const part of el.querySelectorAll<HTMLElement>('[data-at]')) {
    const at = Number(part.dataset.at);
    if (title.contains(part)) tl.to(chars.filter((c) => beat(c) === part), { yPercent: 0, rotate: 0, duration: 0.4, ease: 'power3.out', stagger: 0.009 }, at);
    else tl.fromTo(part, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.38, ease: 'power2.out' }, at);
  }

  // the eyebrow label and body copy are optional; a moment can be a single line
  if (rule && label) {
    tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: 'power2.out' }, tIn)
      .fromTo(label, { autoAlpha: 0, x: -10 }, { autoAlpha: 1, x: 0, duration: 0.35, ease: 'power2.out' }, tIn + 0.06);
  }
  tl.to(chars.filter((c) => !beat(c)), { yPercent: 0, rotate: 0, duration: 0.4, ease: 'power3.out', stagger: 0.009 }, tIn + 0.12);
  if (body && !body.dataset.at) tl.fromTo(body, { autoAlpha: 0, y: 14, filter: 'blur(6px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.38, ease: 'power2.out' }, tIn + 0.38);
  // slow parallax drift for the whole time the chapter is on screen
  tl.fromTo(el, { y: drift }, { y: () => -drift(), duration: tOut - tIn }, tIn);
  if (out !== null) tl.to(inner, { autoAlpha: 0, y: -12, filter: 'blur(8px)', duration: 0.38, ease: 'power1.in' }, tOut - 0.38);
}

/**
 * Builds the one scroll-scrubbed timeline that runs the whole film: hero exit, every chapter's
 * entrance and exit, and the hand-off to the finale. Chapter timings come from the markup.
 */
export function createStory({ section, reduced, tail = 0, filmSeconds = FILM_SECONDS, onProgress }: StoryOptions): Story {
  const length = filmSeconds + tail;
  const hero = section.querySelector('[data-hero]');
  const cue = section.querySelector('[data-scroll-cue]');
  const fade = section.querySelector('[data-stage-fade]');
  const chapters = [...section.querySelectorAll<HTMLElement>('[data-chapter]')].map((el) => ({
    id: el.id,
    el,
    in: Number(el.dataset.in),
    out: el.dataset.out ? Number(el.dataset.out) : null,
  }));

  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  tl.set({}, {}, length); // pad the timeline to the full length of the film (plus any hold)

  tl.to(cue, { autoAlpha: 0, duration: 0.25 }, 0.02).to(
    hero,
    reduced
      ? { autoAlpha: 0, duration: 0.4 }
      : { autoAlpha: 0, y: () => -window.innerHeight * 0.06, filter: 'blur(8px)', duration: 0.55, ease: 'power1.in' },
    0.12,
  );

  for (const chapter of chapters) {
    addChapter(tl, chapter, reduced, length);
    const shiftAt = chapter.el.dataset.toneShift;
    // a chapter that spans both worlds changes its ink as the film's light changes
    if (shiftAt) tl.fromTo(chapter.el, tone('dark'), { ...tone('light'), duration: 0.45 }, Number(shiftAt));
  }

  if (fade) tl.fromTo(fade, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.7 }, filmSeconds - 0.7);

  const trigger = ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom bottom',
    animation: tl,
    scrub: true,
    invalidateOnRefresh: true,
    onUpdate: (self) => report(self.progress),
  });
  function report(scroll: number) {
    onProgress(Math.min(1, (scroll * length) / filmSeconds), scroll);
  }
  report(trigger.progress);

  return {
    chapters,
    trigger,
    length,
    yAt: (seconds) => trigger.start + (seconds / length) * (trigger.end - trigger.start),
  };
}
