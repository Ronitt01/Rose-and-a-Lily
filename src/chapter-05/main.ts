import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/bodoni-moda/opsz-italic.css';
import '@fontsource-variable/jost';
import 'lenis/dist/lenis.css';
import '../styles/tokens.css';
import '../styles/site.css';
import '../styles/chapter.css';

import { bootFilmPage } from '../lib/film-page';

// Chapter 05: A New Bloom. A violet-blue iris opens in an unexplored corner of the garden; the lily turns towards it
// while the rose stands a little farther away. Two Gemini takes joined into one film.
bootFilmPage({
  film: {
    landscape: '/media/chapter-05-a-new-bloom.mp4',
    compact: '/media/chapter-05-a-new-bloom-1080.mp4',
    portrait: '/media/chapter-05-a-new-bloom-portrait.mp4',
    fps: 24,
    seconds: 16.25, // 390 frames: 10s of the part-1 take, then the combined take's last 10s at 1.6x
  },
  // cropped screens follow the story: the rose and lily, the iris as it arrives and opens, the lily beside the iris,
  // the rose as it notices, back to the lily and iris, then the three
  subject: [
    [0, 0.3],
    [1.8, 0.32],
    [3.4, 0.66],
    [5, 0.5],
    [6.2, 0.5],
    [7.4, 0.58],
    [9.6, 0.58],
    [10.6, 0.22],
    [12.1, 0.22],
    [13.3, 0.6],
    [14.8, 0.6],
    [16.25, 0.5],
  ],
  // unused: the grade keys below drive the colour; the page still names its light span
  light: [0, 1],
  // the nav sits on the bright mist over the rose and lily, then the shaded garden where the iris grows
  lightScenes: [[0, 2.2]],
  // hold the final composition so its last lines can be read and the links reached
  tail: 6,
  fx: {
    // as warm as Chapter 04 at first, then a little deeper and cooler once the iris is among them
    grade: [
      [0, 0.55],
      [9, 0.55],
      [16.25, 0.42],
    ],
    // sunbeams through the mist above the three flowers as the camera settles on them
    rays: {
      keys: [
        [6.5, [0.5, -0.12, 0, 0.35]],
        [9, [0.5, -0.12, 0.4, 0.35]],
      ],
      threshold: 0.72,
      tint: [1, 0.92, 0.78],
      motes: 1,
    },
  },
});
