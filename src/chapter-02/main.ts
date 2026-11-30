import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/bodoni-moda/opsz-italic.css';
import '@fontsource-variable/jost';
import 'lenis/dist/lenis.css';
import '../styles/tokens.css';
import '../styles/site.css';
import '../styles/chapter.css';

import { bootFilmPage } from '../lib/film-page';

// Chapter 02: The Arrival of a Lily. Past the roses, rain reaches a sleeping bulb and a lily rises into the light.
bootFilmPage({
  film: { landscape: '/media/chapter-02-arrival-of-a-lily.mp4', compact: '/media/chapter-02-arrival-of-a-lily-1080.mp4', portrait: '/media/chapter-02-arrival-of-a-lily-portrait.mp4', fps: 24 },
  // the pool, the bulb, the stem and the flower all sit at the centre of the frame
  subject: [
    [0, 0.5],
    [10, 0.5],
  ],
  // the dark forest and soil warm into the misty, sunlit clearing as the stem breaks the surface
  light: [4.6, 6.0],
  // the forest pool answers the cursor, and goes still before the cut underground
  water: [1.3, 1.6, 2.35, 2.5],
  // the nav keeps the dark shade over the rose field and forest (the title opens over bright roses), then the misty clearing
  lightScenes: [[5.0, Infinity]],
  tail: 2.5,
  fx: {
    // rain reaches the bulb and its roots ignite: the fuse starts at the bulb's skin (the hole keeps the bulb itself from glowing)
    roots: { origin: [0.5, 0.6], window: [3.85, 4.05, 4.75, 4.95], fuse: [3.9, 4.7], reach: [0.17, 0.8], ground: 0.3, hole: 0.17 },
    // brief focus pulls hide the push through the mist, the cut underground and the rise into the forest
    cuts: [
      [0.9, 1.1, 1.3],
      [2.5, 2.62, 2.75],
      [4.87, 4.95, 5.03],
    ],
    // focus closes gently on the bud as it opens, then holds the lily against slightly softened arches
    focus: [
      [6.2, [0.5, 0.26, 0.3, 0]],
      [6.8, [0.5, 0.3, 0.34, 0.2]],
      [7.6, [0.5, 0.42, 0.42, 0.28]],
    ],
    // shafts from the sun beyond the upper-right canopy; once the lily fills the frame only the top edge emits
    rays: {
      keys: [
        [4.95, [0.82, -0.15, 0, 0.55]],
        [5.4, [0.82, -0.15, 0.85, 0.55]],
        [7.2, [0.8, -0.15, 0.85, 0.45]],
        [7.7, [0.78, -0.15, 0.45, 0.2]],
      ],
      threshold: 0.7,
      tint: [1, 0.94, 0.82],
      motes: 1,
    },
    // the sunlit rose field keeps the light-world grade (its high glow threshold leaves the crimson roses alone); the forest and soil go dark, the clearing light
    grade: [
      [0, 1],
      [0.8, 1],
      [1.3, 0],
      [4.6, 0],
      [6.0, 1],
    ],
    // the film is sharpened when it is made, so the display adds only a touch
    sharpen: 0.25,
    // the dewdrop loupe forms under a resting cursor once the lily has opened
    loupe: [7.4, 7.9],
  },
});
