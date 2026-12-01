// Code shown on the page. Kept in TypeScript so the HTML never needs escaped markup.

export const configSnippet = `// waitkit.ts
import { defineConfig, setupWaitKit } from '@waitkit/core';

export const waitkit = setupWaitKit(
  defineConfig({
    scenarios: {
      'slow-network': [{ url: '/api/*', delay: [800, 2000] }],
      'server-error': [{ url: '/api/*', error: { status: 500 } }],
      flaky: [{ url: '/api/*', error: { rate: 0.3, status: 503 } }],
      timeout: [{ url: '/api/*', timeout: { ms: 5000 } }],
    },
  }),
  { enabled: import.meta.env.DEV },
);`;

export const frameworkSnippets: Record<string, string> = {
  react: `import { WaitKitDevTools, WaitKitProvider } from '@waitkit/react';
import { waitkit } from './waitkit';

export function Root() {
  return (
    <WaitKitProvider controller={waitkit}>
      <App />
      <WaitKitDevTools />
    </WaitKitProvider>
  );
}`,
  vue: `import { waitKitPlugin } from '@waitkit/vue';
import { createApp } from 'vue';
import App from './App.vue';
import { waitkit } from './waitkit';

createApp(App).use(waitKitPlugin(waitkit)).mount('#app');

// App.vue: <WaitKitDevTools /> from '@waitkit/vue'`,
  svelte: `<script>
  import { createWaitKitStore, waitKitDevTools } from '@waitkit/svelte';
  import { waitkit } from './waitkit';

  const waitkitState = createWaitKitStore(waitkit);
</script>

<div use:waitKitDevTools={{ controller: waitkit }}></div>
<p>Scenario: {$waitkitState.scenario ?? 'none'}</p>`,
  angular: `import type { ApplicationConfig } from '@angular/core';
import { provideWaitKit, provideWaitKitDevTools } from '@waitkit/angular';
import { waitkit } from './waitkit';

export const appConfig: ApplicationConfig = {
  providers: [provideWaitKit(waitkit), provideWaitKitDevTools()],
};`,
  vanilla: `import { mountWaitKitDevTools } from '@waitkit/devtools';
import { waitkit } from './waitkit';

const panel = mountWaitKitDevTools(waitkit, { position: 'bottom-right' });
// panel.destroy() removes it again.`,
};

export const installCommands: Record<string, string> = {
  react: 'pnpm add -D @waitkit/core @waitkit/react',
  vue: 'pnpm add -D @waitkit/core @waitkit/vue',
  svelte: 'pnpm add -D @waitkit/core @waitkit/svelte',
  angular: 'pnpm add -D @waitkit/core @waitkit/angular',
  vanilla: 'pnpm add -D @waitkit/core @waitkit/devtools',
};

export interface PackageInfo {
  name: string;
  summary: string;
}

export const packages: readonly PackageInfo[] = [
  { name: 'core', summary: 'Patches fetch and applies delay, error, and timeout rules.' },
  { name: 'react', summary: 'Provider, hooks, and the DevTools component.' },
  { name: 'vue', summary: 'Plugin, composables, and the DevTools component.' },
  { name: 'svelte', summary: 'A state store, context helpers, and a DevTools action.' },
  { name: 'angular', summary: 'Providers, a state signal, and a DevTools provider.' },
  { name: 'devtools', summary: 'The floating panel, framework-free.' },
  { name: 'msw', summary: 'The same effects inside Mock Service Worker handlers.' },
  { name: 'cli', summary: 'waitkit init, list, and validate for config files.' },
];
