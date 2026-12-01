# @waitkit/angular

Angular bindings for [`@waitkit/core`](../core): providers, signal-based inject functions, and a
floating devtools panel to toggle Waitkit and switch scenarios while the app runs. Requires
Angular 17 or later. Everything is plain functions (no decorators, no NgModule), so it works
with standalone apps and needs no extra compiler step.

```sh
npm install -D @waitkit/core @waitkit/angular
```

The package ships ESM only, like `@angular/core` itself.

## Setup

Add the controller to the application providers in `app.config.ts`:

```ts
import { isDevMode, type ApplicationConfig } from '@angular/core';
import { provideWaitKit, provideWaitKitDevTools } from '@waitkit/angular';
import { setupWaitKit } from '@waitkit/core';

import config from './waitkit.config';

const waitkit = setupWaitKit(config, { enabled: isDevMode() });

export const appConfig: ApplicationConfig = {
  providers: [provideWaitKit(waitkit), ...(isDevMode() ? [provideWaitKitDevTools()] : [])],
};
```

`provideWaitKit` returns `EnvironmentProviders`, so it
also works in a route's `providers` or any other environment injector. The controller is stored
under the exported injection token `WAIT_KIT_CONTROLLER`, so `inject(WAIT_KIT_CONTROLLER)` also
works.

## `provideWaitKitDevTools(options?)`

Mounts the panel when the environment injector is created and removes it when that injector is
destroyed (for the root injector, when the app is destroyed). It mounts only on the browser
platform; with server-side rendering nothing is mounted on the server.

A floating panel with an on/off switch, one chip per scenario plus `base` (no scenario), and
the activity of simulated requests. Requests that are still waiting show the remaining time and
a progress bar; finished ones show how they ended (delay, error status, timeout, or aborted).
It collapses to a small launcher that shows the current scenario and how many requests are
waiting, remembers its open state in `localStorage`, and removes itself once the controller is
disposed. The panel lives in a shadow root, so your app's CSS does not affect it. It comes from
[`@waitkit/devtools`](../devtools).

| Option          | Default          | Description                                                    |
| --------------- | ---------------- | -------------------------------------------------------------- |
| `position`      | `'bottom-right'` | `'bottom-right'`, `'bottom-left'`, `'top-right'`, `'top-left'` |
| `defaultOpen`   | `true`           | Start expanded when no open state is stored yet                |
| `maxLogEntries` | `20`             | Number of requests kept in the activity list                   |
| `theme`         | `'dark'`         | `'dark'`, `'light'`, or `'system'`                             |
| `shortcut`      | `'alt+shift+w'`  | Shortcut that toggles the panel; `false` disables it           |

The options type is exported as `WaitKitDevToolsOptions`, and the position union as
`WaitKitDevToolsPosition`.

## Inject functions

Call these in an injection context: a constructor, a field initializer, or
`runInInjectionContext`. Subscriptions end when that context's `DestroyRef` is destroyed (the
component, directive, service, or injector).

### `injectWaitKit()`

Returns a readonly `state` signal that updates whenever the controller changes, also when it is
changed outside Angular, plus `scenarios`, `enable`, `disable`, `setScenario`, `resetScenario`,
and the `controller` itself. The result type is exported as `InjectWaitKitResult`.

```ts
import { Component } from '@angular/core';
import { injectWaitKit } from '@waitkit/angular';

@Component({
  selector: 'app-scenarios',
  template: `
    @for (name of waitkit.scenarios; track name) {
      <button (click)="waitkit.setScenario(name)">
        {{ name }}{{ waitkit.state().scenario === name ? ' ✓' : '' }}
      </button>
    }
    <button (click)="waitkit.resetScenario()">base</button>
  `,
})
export class ScenariosComponent {
  readonly waitkit = injectWaitKit();
}
```

### `injectWaitKitEvent(type, listener)`

Subscribes to a controller event until the injection context is destroyed.

```ts
injectWaitKitEvent('error', (event) => toast(`Simulated failure: ${event.url}`));
```

### `injectWaitKitController()`

Returns the controller from `provideWaitKit`.

All inject functions throw a clear error when no controller has been provided.

## License

Apache-2.0
