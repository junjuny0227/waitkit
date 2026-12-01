import { defineConfig, type UserConfig } from 'tsdown';

// @angular/core ships ESM only, so a CommonJS build could never load it.
const config: UserConfig = defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  platform: 'neutral',
  target: 'es2022',
  dts: true,
  sourcemap: true,
  publint: true,
  attw: { profile: 'esm-only' },
});

export default config;
