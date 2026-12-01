import { defineConfig, type UserConfig } from 'vite';

// Served from https://junjuny0227.github.io/waitkit/, so every asset URL needs the repo prefix.
const config: UserConfig = defineConfig({
  base: '/waitkit/',
});

export default config;
