import type { WaitKitController } from '@waitkit/core';
import { getContext, setContext } from 'svelte';

const controllerKey = Symbol('waitkit.controller');

/** Provides the controller to this component and its descendants. Call during initialization. */
export function setWaitKitController(controller: WaitKitController): void {
  setContext(controllerKey, controller);
}

/** Reads the nearest controller. Call during component initialization. */
export function getWaitKitController(): WaitKitController {
  let controller: WaitKitController | undefined;
  try {
    controller = getContext<WaitKitController | undefined>(controllerKey);
  } catch (cause) {
    throw new Error(
      'getWaitKitController() must be called during Svelte component initialization.',
      {
        cause,
      },
    );
  }

  if (controller === undefined) {
    throw new Error(
      'No Waitkit controller in context. Call setWaitKitController(controller) in a parent component.',
    );
  }

  return controller;
}
