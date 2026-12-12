import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/bodoni-moda/opsz-italic.css';
import '@fontsource-variable/jost';
import 'lenis/dist/lenis.css';
import '../styles/tokens.css';
import '../styles/site.css';
import '../styles/chapter.css';

import { bootFilmPage } from '../lib/film-page';

// Chapter 04: When Flowers Feel. The rose and lily answer one breeze, their roots reach for each other
// underground, and the camera rises to a garden they now share. One continuous Gemini take.
bootFilmPage({
  film: {
    landscape: '/media/chapter-04-when-flowers-feel.mp4',
    compact: '/media/chapter-04-when-flowers-feel-1080.mp4',
    portrait: '/media/chapter-04-when-flowers-feel-portrait.mp4',
    fps: 24,
    seconds: 22, // 528 frames: the 480-frame take, plus in-betweens that slow the underground passage (12.8–16.8s)
  },
  // cropped screens move from the rose to the lily as the breeze reaches her, find the root reaching across, then frame both
  subject: [
    [0, 0.3],
    [3.4, 0.3],
    [6.2, 0.68],
    [9.2, 0.68],
    [11.6, 0.5],
    [12.4, 0.5],
    [14.4, 0.46],
    [16.8, 0.46],
    [17.6, 0.5],
    [22, 0.5],
  ],
  // unused: the grade keys below drive the colour; the page still names its light span
  light: [0, 1],
  // the nav sits on the dark garden, then the sunlit breeze, the dark soil, and the hazy shared garden
  lightScenes: [
    [4.3, 12.2],
    [17.1, Infinity],
  ],
  // hold the final composition so its last line can be read and the links reached
  tail: 4,
  fx: {
    // warmer than Chapter 03: the two worlds now share one light
    grade: [[0, 0.55]],
    // sunbeams through the shared garden as the camera drifts back, with dust drifting in them
    rays: {
      keys: [
        [17.4, [0.45, -0.12, 0, 0.35]],
        [19.5, [0.45, -0.12, 0.5, 0.35]],
      ],
      threshold: 0.72,
      tint: [1, 0.92, 0.78],
      motes: 1,
    },
  },
});
