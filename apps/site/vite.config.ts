import { defineConfig, type UserConfig } from 'vite';

// Served from https://junjuny0227.github.io/Waitkit/ (the repo name is capitalized), so every asset URL needs that prefix.
const config: UserConfig = defineConfig({
  base: '/Waitkit/',
});

export default config;
