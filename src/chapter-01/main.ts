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
  film: { landscape: '/media/chapter-01-birth-of-a-rose.mp4', compact: '/media/chapter-01-birth-of-a-rose-1080.mp4', fps: 24 },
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
  lightFrom: 7.85,
  // keep scrolling for 2.5s of story on the last frame, for the closing composition
  tail: 2.5,
});
