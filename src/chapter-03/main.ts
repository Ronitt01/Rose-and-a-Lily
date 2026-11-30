import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/bodoni-moda/opsz-italic.css';
import '@fontsource-variable/jost';
import 'lenis/dist/lenis.css';
import '../styles/tokens.css';
import '../styles/site.css';
import '../styles/chapter.css';

import { bootFilmPage } from '../lib/film-page';

// Chapter 03: The First Encounter. A petal leaves the rose valley for the lily's sanctuary, and the two
// flowers stand side by side for the first time. Two Gemini takes joined into one film at 10.83s.
bootFilmPage({
  film: {
    landscape: '/media/chapter-03-first-encounter.mp4',
    compact: '/media/chapter-03-first-encounter-1080.mp4',
    fps: 24,
    seconds: 20.8333, // 500 frames
  },
  // cropped screens follow the story: the valley rose, the petal, the lily, then pan between the two flowers
  subject: [
    [0, 0.5],
    [2, 0.52],
    [3, 0.62],
    [5, 0.5],
    [6, 0.6],
    [9.6, 0.6],
    [10.6, 0.42],
    [11.6, 0.3],
    [12.8, 0.3],
    [13.8, 0.7],
    [15.2, 0.7],
    [16.2, 0.55],
    [20.9, 0.52],
  ],
  // unused: the grade keys below drive the colour; the page still names its light span
  light: [0, 1],
  // the stream in the lily's sanctuary answers the cursor until the two takes meet
  water: [3.8, 4.3, 9.4, 9.9],
  // the nav sits on the bright valley sky, then the stone passage and sanctuary, then the misty shared garden
  lightScenes: [
    [0.7, 3.4],
    [11.3, Infinity],
  ],
  // hold the final composition so it can be read and the links reached
  tail: 3,
  fx: {
    // daylight throughout: between the homepage's deep, contrasty grade and the warm light one, for depth without crushing
    grade: [[0, 0.45]],
    // a focus breath over the join between the two takes, so it reads as the lens settling, not a dissolve
    cuts: [[10.62, 10.86, 11.1]],
    // sunbeams through the shared clearing as the camera pulls back, with dust drifting in them
    rays: {
      keys: [
        [17.2, [0.78, -0.12, 0, 0.42]],
        [18.4, [0.78, -0.12, 0.6, 0.42]],
      ],
      threshold: 0.72,
      tint: [1, 0.92, 0.78],
      motes: 1,
    },
  },
});
