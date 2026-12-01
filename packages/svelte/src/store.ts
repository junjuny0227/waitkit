import type { WaitKitController, WaitKitState } from '@waitkit/core';
import { readable, type Readable } from 'svelte/store';

export interface WaitKitStore extends Readable<WaitKitState> {
  controller: WaitKitController;
  /** Scenario names in declaration order. */
  scenarios: readonly string[];
  enable: () => void;
  disable: () => void;
  setScenario: (name: string) => void;
  resetScenario: () => void;
}

/** A readable controller snapshot with actions and a shared, lazy change subscription. */
export function createWaitKitStore(controller: WaitKitController): WaitKitStore {
  const { subscribe } = readable(controller.getState(), (set) => {
    set(controller.getState());
    return controller.on('change', () => set(controller.getState()));
  });

  return {
    subscribe,
    controller,
    scenarios: controller.scenarios,
    enable: controller.enable,
    disable: controller.disable,
    setScenario: controller.setScenario,
    resetScenario: controller.resetScenario,
  };
}
