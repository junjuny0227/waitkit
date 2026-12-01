import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type {
  WaitKitController,
  WaitKitEventListener,
  WaitKitEventType,
  WaitKitState,
} from '@waitkit/core';

import { injectWaitKitController } from './provider';

export interface InjectWaitKitResult {
  /** A readonly signal of the controller's current state snapshot. */
  state: Signal<Readonly<WaitKitState>>;
  controller: WaitKitController;
  /** Scenario names in declaration order. */
  scenarios: readonly string[];
  enable: () => void;
  disable: () => void;
  setScenario: (name: string) => void;
  resetScenario: () => void;
}

/** Returns the current controller snapshot as a signal, plus its actions. */
export function injectWaitKit(): InjectWaitKitResult {
  const controller = injectWaitKitController();
  const state = signal(controller.getState());
  inject(DestroyRef).onDestroy(
    controller.on('change', () => {
      state.set(controller.getState());
    }),
  );

  return {
    state: state.asReadonly(),
    controller,
    scenarios: controller.scenarios,
    enable: controller.enable,
    disable: controller.disable,
    setScenario: controller.setScenario,
    resetScenario: controller.resetScenario,
  };
}

/** Subscribes to a controller event until the current injection context is destroyed. */
export function injectWaitKitEvent<K extends WaitKitEventType>(
  type: K,
  listener: WaitKitEventListener<K>,
): void {
  const controller = injectWaitKitController();
  inject(DestroyRef).onDestroy(controller.on(type, listener));
}
