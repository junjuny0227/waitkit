import type { WaitKitController } from '@waitkit/core';
import { hasInjectionContext, inject, provide, type InjectionKey, type Plugin } from 'vue';

/** Shared injection key for the Waitkit controller. */
export const WaitKitKey: InjectionKey<WaitKitController> = Symbol('WaitKit');

/** Installs a controller for the entire Vue app. */
export function waitKitPlugin(controller: WaitKitController): Plugin {
  return {
    install(app) {
      app.provide(WaitKitKey, controller);
    },
  };
}

/** Provides a controller to descendants of the current component. */
export function provideWaitKit(controller: WaitKitController): void {
  provide(WaitKitKey, controller);
}

/** Returns the nearest provided controller. */
export function useWaitKitController(): WaitKitController {
  const controller = hasInjectionContext() ? inject(WaitKitKey, undefined) : undefined;
  if (controller === undefined) {
    throw new Error(
      'No Waitkit controller found. Install waitKitPlugin() or provideWaitKit() in an ancestor component.',
    );
  }
  return controller;
}
