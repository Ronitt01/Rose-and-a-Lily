import { defineConfig, type Connect, type Plugin } from 'vite';
import { wgslVitePlugin } from '@vgpu/wgsl/loader-vite';

/** Pages built as <name>/index.html; served at /<name>, as Vercel's cleanUrls does in production. */
const PAGES = ['chapter-01', 'chapter-02', 'chapter-03', 'chapter-04', 'chapter-05'];

// dev and `vite preview` only: let /chapter-01 (no trailing slash) load chapter-01/index.html
const cleanUrls: Connect.NextHandleFunction = (req, _res, next) => {
  const [path, query] = (req.url ?? '').split('?');
  if (PAGES.includes(path.slice(1))) req.url = `${path}/${query ? `?${query}` : ''}`;
  next();
};
const cleanUrlsPlugin: Plugin = {
  name: 'clean-urls',
  configureServer: (server) => void server.middlewares.use(cleanUrls),
  configurePreviewServer: (server) => void server.middlewares.use(cleanUrls),
};

// Prepares .wgsl imports at build time, so the browser never ships a WGSL parser.
// One HTML entry per page: the homepage and each chapter.
export default defineConfig({
  appType: 'mpa',
  plugins: [wgslVitePlugin(), cleanUrlsPlugin],
  build: {
    rolldownOptions: {
      input: { home: 'index.html', ...Object.fromEntries(PAGES.map((page) => [page, `${page}/index.html`])) },
    },
  },
});
