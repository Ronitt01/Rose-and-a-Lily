import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/bodoni-moda/opsz-italic.css';
import '@fontsource-variable/jost';
import 'lenis/dist/lenis.css';
import './styles/tokens.css';
import './styles/site.css';

import { bootFilmPage } from './lib/film-page';
import { bindFinale } from './ui/finale';

// Homepage: the rose and the lily, together.
bootFilmPage({
  film: { landscape: '/media/blooms.mp4', compact: '/media/blooms-1080.mp4', fps: 24 },
  light: [3.3, 3.9],
  water: [4.85, 5.3],
  setup: ({ scroll, reduced }) => bindFinale(document.querySelector<HTMLElement>('[data-finale]')!, scroll.scrollTo, reduced),
});
