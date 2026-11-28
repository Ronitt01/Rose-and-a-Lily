import type { ScrollTo } from '../lib/smooth-scroll';
import { LIGHT_FROM, type Story } from '../story/story';

/** Seconds after a chapter starts at which its text is fully revealed; nav jumps land here. */
const SETTLED = 0.75;

/** Story seconds [from, to) during which the film behind the nav is bright, so the nav wears dark ink. */
export type LightScenes = readonly (readonly [number, number])[];

/**
 * Wires the fixed chrome to the story: nav jumps, the active chapter, the light/dark scene
 * the nav adapts to, and the progress rail. Returns the per-scroll update.
 */
export function bindChrome(story: Story, scrollTo: ScrollTo, lightScenes: LightScenes = [[LIGHT_FROM, Infinity]]) {
  const root = document.documentElement;
  const rail = document.querySelector<HTMLElement>('[data-progress]')!;
  const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-goto]')].map((link) => ({
    link,
    chapter: story.chapters.find((c) => c.id === link.dataset.goto),
  }));

  for (const { link, chapter } of links) {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      scrollTo(chapter ? story.yAt(chapter.in + SETTLED) : 0);
    });
  }

  for (const chapter of story.chapters) {
    const tick = document.createElement('span');
    tick.className = 'progress__tick';
    tick.style.setProperty('--at', String(chapter.in / story.length));
    rail.append(tick);
  }

  /** progress: 0–1 through the whole story timeline. */
  return (progress: number) => {
    const seconds = progress * story.length;
    const scene = lightScenes.some(([from, to]) => seconds >= from && seconds < to) ? 'light' : 'dark';
    if (root.dataset.scene !== scene) root.dataset.scene = scene;
    rail.style.setProperty('--p', progress.toFixed(4));
    for (const { link, chapter } of links) {
      const active = !!chapter && seconds >= chapter.in && seconds <= (chapter.out ?? story.length);
      if (active !== link.hasAttribute('aria-current')) link.toggleAttribute('aria-current', active);
    }
  };
}
