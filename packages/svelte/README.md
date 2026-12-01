# @waitkit/svelte

A readable store, context helpers, and a floating DevTools action for [`@waitkit/core`](../core).
Works with Svelte 4 and 5. Use Waitkit only in development.

```sh
npm install -D @waitkit/core @waitkit/svelte
```

## Readable store

Create a controller with `setupWaitKit(config)` in your browser's development entry point and
pass it to your controls. Avoid running `setupWaitKit` in a server entry point: it patches the
current environment's `fetch`.

```svelte
<script lang="ts">
  import type { WaitKitController } from '@waitkit/core';
  import { createWaitKitStore } from '@waitkit/svelte';

  export let controller: WaitKitController;

  const waitkit = createWaitKitStore(controller);
</script>

<p>Simulation: {$waitkit.enabled ? 'on' : 'off'} · Scenario: {$waitkit.scenario ?? 'base'}</p>
<button on:click={$waitkit.enabled ? waitkit.disable : waitkit.enable}>Toggle simulation</button>
<button on:click={waitkit.resetScenario}>Base rules</button>
{#each waitkit.scenarios as name}
  <button on:click={() => waitkit.setScenario(name)}>{name}</button>
{/each}
```

`createWaitKitStore(controller)` returns a `WaitKitStore`: a readable store of `WaitKitState`
(`enabled`, `scenario`, and `disposed`) plus `controller`, `scenarios` (names in declaration
order), `enable`, `disable`, `setScenario`, and `resetScenario`. Use `$waitkit` for the current
state and `waitkit` for the actions. The store listens to the controller only while it has
subscribers and reflects changes made directly on the controller, too.

## Context

To share one controller among descendants without passing it through props, call
`setWaitKitController(controller)` in the parent component's instance script during
initialization. In a child component, read it at initialization:

```svelte
<script lang="ts">
  import { createWaitKitStore, getWaitKitController } from '@waitkit/svelte';

  const waitkit = createWaitKitStore(getWaitKitController());
</script>

<p>Scenario: {$waitkit.scenario ?? 'base'}</p>
```

`getWaitKitController()` returns the nearest controller and throws if none was provided. Both
helpers must be called during component initialization, not in a callback or module script.

## DevTools action

With a controller from props or context, attach `waitKitDevTools` to a DOM element in development:

```svelte
<script lang="ts">
  import { getWaitKitController, waitKitDevTools } from '@waitkit/svelte';

  const controller = getWaitKitController();
</script>

{#if import.meta.env.DEV}
  <div use:waitKitDevTools={{ controller, theme: 'system' }}></div>
{/if}
```

The panel attaches to `document.body` in a shadow root, not inside the element that has the
`use:` directive. Removing that element removes the panel without disposing the controller.
The action takes a `WaitKitDevToolsParameters` object: a required `controller` plus the options
below. Changing options on the same controller keeps the current open state and activity;
changing the controller remounts the panel.

| Option          | Default          | Description                                                           |
| --------------- | ---------------- | --------------------------------------------------------------------- |
| `position`      | `'bottom-right'` | `'bottom-right'`, `'bottom-left'`, `'top-right'`, or `'top-left'`.    |
| `defaultOpen`   | `true`           | Initial open state if local storage has no saved value.               |
| `maxLogEntries` | `20`             | Number of requests kept in the activity list, newest first.           |
| `theme`         | `'dark'`         | `'dark'`, `'light'`, or `'system'` to follow the system color scheme. |
| `shortcut`      | `'alt+shift+w'`  | Modifiers plus a letter; `false` disables the shortcut.               |

## License

Apache-2.0
