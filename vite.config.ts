import { defineConfig } from 'vite';
import { wgslVitePlugin } from '@vgpu/wgsl/loader-vite';

// Prepares .wgsl imports at build time, so the browser never ships a WGSL parser.
export default defineConfig({ plugins: [wgslVitePlugin()] });
