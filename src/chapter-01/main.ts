import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/bodoni-moda/opsz-italic.css';
import '@fontsource-variable/jost';
import 'lenis/dist/lenis.css';
import '../styles/tokens.css';
import '../styles/site.css';
import '../styles/chapter.css';

import { bootFilmPage } from '../lib/film-page';

// Chapter 01: The Birth of a Rose. A bullet falls into a barren valley; a garden grows where it lands.
bootFilmPage({
  film: { landscape: '/media/chapter-01-birth-of-a-rose.mp4', compact: '/media/chapter-01-birth-of-a-rose-1080.mp4', portrait: '/media/chapter-01-birth-of-a-rose-portrait.mp4', fps: 24 },
  // the bullet: centred, drifting right as it launches, centred again as it falls and lands
  subject: [
    [0, 0.49],
    [1.2, 0.55],
    [2.4, 0.52],
    [3.6, 0.5],
    [10, 0.5],
  ],
  // the dark valley warms into the sunlit rose garden as the camera rises at 8s
  light: [7.3, 8.2],
  lightScenes: [[7.85, Infinity]],
  // keep scrolling for 2.5s of story on the last frame, for the closing composition
  tail: 2.5,
  fx: {
    // the film is sharpened when it is made, so the display adds only a touch
    sharpen: 0.25,
    // the shell strikes the valley at 4.0s (frame 96); a ring outruns the film's own gold ripples
    shock: { t: 4.0, at: [0.5, 0.67], strength: 1 },
    // light runs out along the gold roots from beneath the shell, then fades as the roses take the frame
    roots: { origin: [0.5, 0.6], window: [4.85, 5.2, 7.4, 7.9], fuse: [4.9, 6.2], reach: [0, 0.9], ground: 0.58, hole: 0.03 },
    // a focus breath as the camera rises from the roots to the garden
    cuts: [[7.7, 7.95, 8.3]],
    // soft shafts from the bright sky over the garden
    rays: { keys: [[7.8, [0.55, -0.15, 0, 0.25]], [8.6, [0.55, -0.15, 0.4, 0.25]]], threshold: 0.72, tint: [1, 0.86, 0.68], motes: 0 },
  },
});
