import type { WaitKitController } from '@waitkit/core';
import {
  mountWaitKitDevTools,
  type WaitKitDevToolsHandle,
  type WaitKitDevToolsOptions,
} from '@waitkit/devtools';

export interface WaitKitDevToolsParameters extends WaitKitDevToolsOptions {
  controller: WaitKitController;
}

/** Svelte action that mounts the floating DevTools panel on `document.body`. */
export function waitKitDevTools(
  _node: HTMLElement,
  { controller, ...options }: WaitKitDevToolsParameters,
): { update: (parameters: WaitKitDevToolsParameters) => void; destroy: () => void } {
  let handle: WaitKitDevToolsHandle | undefined = mountWaitKitDevTools(controller, options);

  return {
    update({ controller: nextController, ...nextOptions }) {
      if (handle === undefined) return;

      if (nextController === controller) {
        handle.update(nextOptions);
      } else {
        handle.destroy();
        controller = nextController;
        handle = mountWaitKitDevTools(nextController, nextOptions);
      }
    },
    destroy() {
      handle?.destroy();
      handle = undefined;
    },
  };
}
