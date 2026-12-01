import type {
  WaitKitController,
  WaitKitEventListener,
  WaitKitEventType,
  WaitKitState,
} from '@waitkit/core';
import { getCurrentScope, onScopeDispose, shallowReadonly, shallowRef, type Ref } from 'vue';

import { useWaitKitController } from './provider';

export interface UseWaitKitResult {
  /** A readonly ref to the controller's current state snapshot. */
  state: Readonly<Ref<Readonly<WaitKitState>>>;
  controller: WaitKitController;
  /** Scenario names in declaration order. */
  scenarios: readonly string[];
  enable: () => void;
  disable: () => void;
  setScenario: (name: string) => void;
  resetScenario: () => void;
}

function subscribe<K extends WaitKitEventType>(
  controller: WaitKitController,
  type: K,
  listener: WaitKitEventListener<K>,
): void {
  if (!getCurrentScope()) {
    throw new Error(
      'Waitkit subscriptions require an active Vue effect scope. Call the composable in setup().',
    );
  }
  onScopeDispose(controller.on(type, listener));
}

/** Returns the current controller snapshot and its actions. */
export function useWaitKit(): UseWaitKitResult {
  const controller = useWaitKitController();
  const state = shallowRef(controller.getState());
  subscribe(controller, 'change', () => {
    state.value = controller.getState();
  });

  return {
    state: shallowReadonly(state),
    controller,
    scenarios: controller.scenarios,
    enable: controller.enable,
    disable: controller.disable,
    setScenario: controller.setScenario,
    resetScenario: controller.resetScenario,
  };
}

/** Subscribes to a controller event until the current Vue effect scope is disposed. */
export function useWaitKitEvent<K extends WaitKitEventType>(
  type: K,
  listener: WaitKitEventListener<K>,
): void {
  subscribe(useWaitKitController(), type, listener);
}
