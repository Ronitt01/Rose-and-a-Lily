import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/bodoni-moda/opsz-italic.css';
import '@fontsource-variable/jost';
import 'lenis/dist/lenis.css';
import './styles/tokens.css';
import './styles/site.css';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { createSmoothScroll } from './lib/smooth-scroll';
import { loadVideo } from './lib/video-loader';
import { createVideoScrubber, type VideoScrubber } from './lib/video-scrubber';
import { createFraming } from './lib/framing';
import { createStory, FILM_SECONDS } from './story/story';
import { createLoadProgress, revealHero } from './story/intro';
import { bindChrome } from './ui/chrome';
import { bindFinale } from './ui/finale';
import type { FilmRenderer } from './gpu/renderer';

/**
 * The film: the 720p source AI-upscaled (Real-ESRGAN x4plus) and encoded at 2560×1440 with a keyframe
 * every 3 frames and no B-frames (ffmpeg -crf 18 -g 3 -bf 0), so any frame decodes in at most three steps
 * in either scroll direction. Phones and small screens get a 1080p cut of the same film (14 MB instead of 19.5 MB).
 * A portrait cut can be added later: set `portrait` to its path and phones held upright load it instead;
 * framing adapts to whichever aspect ratio loads.
 */
const FILM = { landscape: '/media/blooms.mp4', compact: '/media/blooms-1080.mp4', portrait: null as string | null, fps: 24 };

gsap.registerPlugin(ScrollTrigger, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });
history.scrollRestoration = 'manual';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

async function main() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const compact = matchMedia('(max-width: 900px), (pointer: coarse)').matches;

  const scroll = createSmoothScroll(!reduced);
  scroll.lock();
  window.scrollTo(0, 0);

  const stage = $('[data-stage]');
  const video = $<HTMLVideoElement>('.stage__video');
  const frame = createFraming(stage, () => (video.videoWidth ? video.videoWidth / video.videoHeight : 16 / 9));

  let scrubber: VideoScrubber | undefined;
  let gpuFilm: FilmRenderer | undefined;
  let updateChrome: ((progress: number) => void) | undefined;
  const story = createStory({
    section: $('[data-story]'),
    reduced,
    onProgress: (progress) => {
      scrubber?.setProgress(progress);
      const frameX = frame(progress * FILM_SECONDS);
      gpuFilm?.update(progress * FILM_SECONDS, frameX);
      updateChrome?.(progress);
    },
  });
  updateChrome = bindChrome(story, scroll.scrollTo);
  updateChrome(story.trigger.progress);
  bindFinale($('[data-finale]'), scroll.scrollTo, reduced);

  const loader = $('[data-loader]');
  const setLoadProgress = createLoadProgress(loader);
  const src = FILM.portrait && matchMedia('(orientation: portrait)').matches ? FILM.portrait : compact ? FILM.compact : FILM.landscape;
  try {
    await loadVideo(video, src, setLoadProgress);
    scrubber = createVideoScrubber(video, FILM.fps);
    scrubber.setProgress(story.trigger.progress);
    stage.classList.add('is-ready');
  } catch (error) {
    // the story still works over still frames of the film
    console.warn('[blooms] The film could not be loaded; showing stills instead.', error);
    stage.classList.add('is-fallback');
  }

  // WebGPU finish (sharpening, glow, grade, pond ripples); the plain video stays underneath as the fallback
  if (scrubber && !reduced && 'gpu' in navigator) {
    try {
      const { createFilmRenderer } = await import('./gpu/renderer');
      gpuFilm = await createFilmRenderer($<HTMLCanvasElement>('.stage__gpu'), video, {
        compact,
        onFailure: (error) => {
          console.warn('[blooms] WebGPU effects stopped; showing the plain film.', error);
          gpuFilm = undefined;
          stage.classList.remove('is-gpu');
        },
      });
      const seconds = story.trigger.progress * FILM_SECONDS;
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
  if (!reduced) {
    if (finePointer) (await import('./ui/cursor')).createCursor($('[data-cursor]'));
  }
}

main();
