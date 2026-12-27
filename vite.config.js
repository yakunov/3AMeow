import { defineConfig } from 'vite';
// относительные пути: игра работает из любой папки, в том числе на GitHub Pages
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1200 } });
