import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/bodoni-moda/opsz-italic.css';
import '@fontsource-variable/jost';
import 'lenis/dist/lenis.css';
import '../styles/tokens.css';
import '../styles/site.css';
import '../styles/chapter.css';

import { bootFilmPage } from '../lib/film-page';

// Chapter 03: The First Encounter. A petal leaves the rose valley for the lily's sanctuary; the rose rises
// beside the lily, and their roots reach for the same water. One continuous Gemini take.
bootFilmPage({
  film: {
    landscape: '/media/chapter-03-first-encounter.mp4',
    compact: '/media/chapter-03-first-encounter-1080.mp4',
    portrait: '/media/chapter-03-first-encounter-portrait.mp4',
    fps: 24,
    seconds: 35, // 840 frames: the 720-frame take, plus in-betweens that slow the petal's flight (2–12s)
  },
  // cropped screens follow the story: the valley rose, the petal through the passage, the lily, then both flowers
  subject: [
    [0, 0.5],
    [2, 0.5],
    [3.2, 0.58],
    [4.4, 0.5],
    [7, 0.45],
    [9, 0.33],
    [11, 0.42],
    [12.5, 0.48],
    [14, 0.45],
    [17, 0.5],
    [20, 0.48],
    [21.5, 0.42],
    [22.2, 0.3],
    [26.5, 0.33],
    [28.3, 0.66], // as they meet, narrow screens pan from the lily to the rose…
    [29.2, 0.66],
    [31, 0.34], // …back to the lily, "different in every way"…
    [31.6, 0.34],
    [34, 0.5], // …and settle on the shared water beneath their roots
    [35, 0.5],
  ],
  // unused: the grade keys below drive the colour; the page still names its light span
  light: [0, 1],
  // the sanctuary's stream answers the cursor until the camera sinks below the ground
  water: [10.5, 11.5, 30, 31],
  // the nav sits on the bright valley sky, then the dark stone passage and shaded sanctuary, then the hazy shared garden
  lightScenes: [
    [0.7, 4.4],
    [19.4, Infinity], // from just before "their worlds began to meet", so no caption changes ink mid-line
  ],
  // hold the final composition so it can be read and the links reached
  tail: 3,
  fx: {
    // daylight throughout: between the homepage's deep, contrasty grade and the warm light one, for depth without crushing
    grade: [[0, 0.45]],
    // sunbeams through the arch into the shared clearing as the camera sinks to the roots, with dust drifting in them
    rays: {
      keys: [
        [29.5, [0.5, -0.12, 0, 0.35]],
        [31.5, [0.5, -0.12, 0.55, 0.35]],
      ],
      threshold: 0.72,
      tint: [1, 0.92, 0.78],
      motes: 1,
    },
  },
});
