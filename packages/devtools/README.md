# @waitkit/devtools

A framework-free floating panel for turning Waitkit simulation on or off, choosing a scenario,
and watching simulated requests and their countdowns. It mounts in a shadow root so the app’s CSS
does not style the panel. Use it only in development.

## Install

```sh
npm install -D @waitkit/core @waitkit/devtools
```

React, Vue, and Svelte users should use their framework adapter (`@waitkit/react`, `@waitkit/vue`,
or `@waitkit/svelte`) to manage the panel’s lifecycle.

## Vanilla usage

```ts
import { setupWaitKit } from '@waitkit/core';
import { mountWaitKitDevTools } from '@waitkit/devtools';

// Run after document.body exists, in development only.
const controller = setupWaitKit({
  rules: [],
  scenarios: {
    slow: [{ url: '/api/*', delay: 1500 }],
  },
});

const panel = mountWaitKitDevTools(controller, { theme: 'system' });

// Replace options without resetting panel activity or open state.
panel.update({ theme: 'system', position: 'bottom-left' });

// When leaving the development view:
panel.destroy();
controller.dispose();
```

## API

`mountWaitKitDevTools(controller, options?)` accepts a `WaitKitController` and optional
`WaitKitDevToolsOptions`. It returns a `WaitKitDevToolsHandle` with two methods:

- `update(options)` replaces the options, using the defaults below for omitted fields. It keeps
  the current open state and activity, trimming older entries if the limit is reduced.
- `destroy()` removes the panel and its subscriptions without disposing the controller. Calling it
  again is safe. Disposing the controller also removes the panel.

On the server, mounting returns a no-op handle.

| Option          | Values                          | Default          | Behavior                                                |
| --------------- | ------------------------------- | ---------------- | ------------------------------------------------------- |
| `position`      | `WaitKitDevToolsPosition`       | `'bottom-right'` | Corner the panel sits in.                               |
| `defaultOpen`   | `boolean`                       | `true`           | Initial open state if local storage has no saved value. |
| `maxLogEntries` | `number`                        | `20`             | Number of requests kept, newest first.                  |
| `theme`         | `'dark'`, `'light'`, `'system'` | `'dark'`         | `system` follows `prefers-color-scheme`.                |
| `shortcut`      | `string` or `false`             | `'alt+shift+w'`  | Modifiers plus a letter; `false` disables the shortcut. |

`WaitKitDevToolsPosition` is `'bottom-right'`, `'bottom-left'`, `'top-right'`, or `'top-left'`.
