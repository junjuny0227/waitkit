# @waitkit/vue

Vue 3 bindings for [`@waitkit/core`](../core): a plugin, composables, and a floating devtools
panel to toggle Waitkit and switch scenarios while the app runs. Requires Vue 3.3 or later.

```sh
npm install -D @waitkit/core @waitkit/vue
```

## Setup

Install the controller for the whole app with `waitKitPlugin`:

```ts
import { setupWaitKit } from '@waitkit/core';
import { waitKitPlugin } from '@waitkit/vue';
import { createApp } from 'vue';

import App from './App.vue';
import config from './waitkit.config';

const waitkit = setupWaitKit(config, { enabled: import.meta.env.DEV });

createApp(App).use(waitKitPlugin(waitkit)).mount('#app');
```

Or provide it to one component subtree from `setup()` with `provideWaitKit`:

```ts
import { provideWaitKit } from '@waitkit/vue';

provideWaitKit(waitkit);
```

Both store the controller under the exported injection key `WaitKitKey`, so
`inject(WaitKitKey)` also works.

## `<WaitKitDevTools />`

```vue
<script setup lang="ts">
import { WaitKitDevTools } from '@waitkit/vue';

const dev = import.meta.env.DEV;
</script>

<template>
  <RouterView />
  <WaitKitDevTools v-if="dev" theme="system" />
</template>
```

A floating panel with an on/off switch, one chip per scenario plus `base` (no scenario), and
the activity of simulated requests. Requests that are still waiting show the remaining time and
a progress bar; finished ones show how they ended (delay, error status, timeout, or aborted).
It collapses to a small launcher that shows the current scenario and how many requests are
waiting, remembers its open state in `localStorage`, and renders nothing once the controller
is disposed. The panel lives in a shadow root, so your app's CSS does not affect it.

The panel itself comes from [`@waitkit/devtools`](../devtools); this component mounts it for the
injected controller when it mounts, updates it when props change, and removes it on unmount. It
renders nothing in the Vue tree, and nothing on the server (`renderToString` is safe).

| Prop            | Default          | Description                                                    |
| --------------- | ---------------- | -------------------------------------------------------------- |
| `position`      | `'bottom-right'` | `'bottom-right'`, `'bottom-left'`, `'top-right'`, `'top-left'` |
| `defaultOpen`   | `true`           | Start expanded when no open state is stored yet                |
| `maxLogEntries` | `20`             | Number of requests kept in the activity list                   |
| `theme`         | `'dark'`         | `'dark'`, `'light'`, or `'system'`                             |
| `shortcut`      | `'alt+shift+w'`  | Shortcut that toggles the panel; `false` disables it           |

The props type is exported as `WaitKitDevToolsProps`, and the position union as
`WaitKitDevToolsPosition`.

## Composables

Call these in `setup()` (or `<script setup>`). Subscriptions end when the component's effect
scope is disposed.

### `useWaitKit()`

Returns a readonly `state` ref that updates whenever the controller changes, also when it is
changed outside Vue, plus `scenarios`, `enable`, `disable`, `setScenario`, `resetScenario`, and
the `controller` itself. The result type is exported as `UseWaitKitResult`.

```vue
<script setup lang="ts">
import { useWaitKit } from '@waitkit/vue';

const { state, scenarios, setScenario, resetScenario } = useWaitKit();
</script>

<template>
  <button v-for="name in scenarios" :key="name" @click="setScenario(name)">
    {{ name }}{{ state.scenario === name ? ' ✓' : '' }}
  </button>
  <button @click="resetScenario()">base</button>
</template>
```

### `useWaitKitEvent(type, listener)`

Subscribes to a controller event until the component unmounts.

```ts
useWaitKitEvent('error', (event) => toast(`Simulated failure: ${event.url}`));
```

### `useWaitKitController()`

Returns the controller from the nearest `waitKitPlugin` or `provideWaitKit`.

All composables throw a clear error when no controller has been provided.

## License

Apache-2.0
