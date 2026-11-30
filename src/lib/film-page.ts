import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { createSmoothScroll, type SmoothScroll } from './smooth-scroll';
import { loadVideo } from './video-loader';
import { createVideoScrubber, type VideoScrubber } from './video-scrubber';
import { createFraming, PORTRAIT_WIDTH, portraitLeftAt, type SubjectPath } from './framing';
import { createStory, FILM_SECONDS, type Story } from '../story/story';
import { createLoadProgress, revealHero } from '../story/intro';
import { bindChrome, type LightScenes } from '../ui/chrome';
import type { FadeSpan, FilmRenderer } from '../gpu/renderer';
import type { FilmFx } from '../gpu/beats';

export interface FilmPageOptions {
  /**
   * Every film is AI-upscaled and encoded with a keyframe every 3 frames and no B-frames
   * (ffmpeg -crf 18 -g 3 -bf 0), so any frame decodes in at most three steps in either scroll
   * direction. `compact` is a 1080p cut for phones and small screens. `portrait` is a 960×1440 cut that
   * follows `subject` (see portraitLeftAt); phones held upright load it for full-height detail.
   */
  film: { landscape: string; compact: string; portrait?: string; fps: number; /** Film length in seconds (default 10). */ seconds?: number };
  /** Where the subject sits across the frame over time, for cropped (narrow) screens. */
  subject?: SubjectPath;
  /** Film seconds over which the WebGPU grade turns from the dark world to the warm, light one. */
  light: readonly [number, number];
  /** Film seconds over which the film shows water that answers the cursor. */
  water?: FadeSpan;
  /** Chapter story beats drawn by WebGPU (shockwave, roots, lens, light shafts, dewdrop); omit on the homepage. */
  fx?: FilmFx;
  /** Story seconds during which the fixed nav wears dark ink over a bright scene. */
  lightScenes?: LightScenes;
  /** Seconds the story keeps scrolling after the film ends, holding its last frame. */
  tail?: number;
  /** Page-specific wiring, run once the story exists. */
  setup?(page: { story: Story; scroll: SmoothScroll; reduced: boolean }): void;
}

gsap.registerPlugin(ScrollTrigger, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });
history.scrollRestoration = 'manual';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

/** Boots a scroll-scrubbed film page: loader, film, story timeline, chrome, WebGPU finish, cursor. */
export async function bootFilmPage({ film, subject, light, water, fx, lightScenes, tail, setup }: FilmPageOptions) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const compact = matchMedia('(max-width: 900px), (pointer: coarse)').matches;

  const filmSeconds = film.seconds ?? FILM_SECONDS;
  const portrait = !!film.portrait && matchMedia('(orientation: portrait) and (max-aspect-ratio: 2/3)').matches;
  const src = portrait ? film.portrait! : compact ? film.compact : film.landscape;

  const scroll = createSmoothScroll(!reduced);
  scroll.lock();
  window.scrollTo(0, 0);

  const stage = $('[data-stage]');
  const video = $<HTMLVideoElement>('.stage__video');
  const frame = createFraming(stage, () => (video.videoWidth ? video.videoWidth / video.videoHeight : 16 / 9), portrait ? [[0, 0.5]] : subject); // the portrait cut already follows the subject

  let scrubber: VideoScrubber | undefined;
  let gpuFilm: FilmRenderer | undefined;
  let updateChrome: ((progress: number) => void) | undefined;
  const story = createStory({
    section: $('[data-story]'),
    reduced,
    tail,
    filmSeconds,
    onProgress: (progress, scrolled) => {
      scrubber?.setProgress(progress);
      const frameX = frame(progress * filmSeconds);
      gpuFilm?.update(progress * filmSeconds, frameX);
      updateChrome?.(scrolled);
    },
  });
  updateChrome = bindChrome(story, scroll.scrollTo, lightScenes);
  updateChrome(story.trigger.progress);
  setup?.({ story, scroll, reduced });

  const loader = $('[data-loader]');
  const setLoadProgress = createLoadProgress(loader);
  try {
    await loadVideo(video, src, setLoadProgress);
    // the story is timed to the film; a re-encoded film of another length would put every caption off its moment
    if (Math.abs(video.duration - filmSeconds) > 0.1) console.warn(`[blooms] The film is ${video.duration.toFixed(2)}s but the story is timed for ${filmSeconds}s.`);
    scrubber = createVideoScrubber(video, film.fps);
    scrubber.setProgress(Math.min(1, (story.trigger.progress * story.length) / filmSeconds));
    stage.classList.add('is-ready');
  } catch (error) {
    // the story still works over still frames of the film
    console.warn('[blooms] The film could not be loaded; showing stills instead.', error);
    stage.classList.add('is-fallback');
  }

  // WebGPU finish (sharpening, glow, grade, water ripples); the plain video stays underneath as the fallback
  if (scrubber && !reduced && 'gpu' in navigator) {
    try {
      const { createFilmRenderer } = await import('../gpu/renderer');
      gpuFilm = await createFilmRenderer($<HTMLCanvasElement>('.stage__gpu'), video, {
        compact,
        light,
        water,
        fx,
        crop: portrait ? (s) => [portraitLeftAt(s, subject), PORTRAIT_WIDTH] : undefined,
        onFailure: (error) => {
          console.warn('[blooms] WebGPU effects stopped; showing the plain film.', error);
          gpuFilm = undefined;
          stage.classList.remove('is-gpu');
        },
      });
      const seconds = Math.min(filmSeconds, story.trigger.progress * story.length);
      gpuFilm.update(seconds, frame(seconds));
      stage.classList.add('is-gpu');
    } catch (error) {
      console.info('[blooms] WebGPU unavailable; showing the plain film.', error);
    }
  }

  await Promise.all([setLoadProgress(1), document.fonts.ready]);
  ScrollTrigger.refresh();
  revealHero(loader, $('[data-hero]'), $('[data-scroll-cue]'), reduced);
  scroll.unlock();

  // decoration, loaded after the film is on screen
  if (!reduced && finePointer) (await import('../ui/cursor')).createCursor($('[data-cursor]'));
}
