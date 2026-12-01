# @waitkit/angular

## 1.1.1

### Patch Changes

- 39f1a22: Point `repository` and `bugs` at the renamed GitHub repository, `junjuny0227/Waitkit`. npm checks `repository.url` against the provenance statement case-sensitively.
- Updated dependencies [39f1a22]
  - @waitkit/core@1.1.1
  - @waitkit/devtools@1.1.1

## 1.1.0

### Minor Changes

- 335c858: Add framework adapters built on a shared, framework-free devtools panel.
  
  - `@waitkit/devtools`: `mountWaitKitDevTools(controller, options?)` mounts the floating panel in plain DOM and returns a `{ update(options), destroy() }` handle. It exports the `WaitKitDevToolsOptions`, `WaitKitDevToolsPosition`, and `WaitKitDevToolsHandle` types and does nothing on the server.
  - `@waitkit/vue` (Vue 3.3+): `waitKitPlugin`, `provideWaitKit`, `useWaitKitController`, `useWaitKit`, `useWaitKitEvent`, and a `WaitKitDevTools` component with the same props as the React one.
  - `@waitkit/svelte` (Svelte 4+): `createWaitKitStore`, `setWaitKitController`, `getWaitKitController`, and the `waitKitDevTools` action (`use:waitKitDevTools={{ controller, ...options }}`).
  - `@waitkit/angular` (Angular 17+, ESM only): `provideWaitKit`, the `WAIT_KIT_CONTROLLER` token, `injectWaitKitController`, `injectWaitKit` (a readonly state signal plus actions), `injectWaitKitEvent`, and `provideWaitKitDevTools(options?)`, which mounts the panel in the browser and removes it when the injector is destroyed.
  - `@waitkit/react`: `WaitKitDevTools` keeps its name and props and is now a thin wrapper over `@waitkit/devtools`.

### Patch Changes

- Updated dependencies [335c858]
  - @waitkit/devtools@1.1.0
  - @waitkit/core@1.1.0
