import {
  DestroyRef,
  ENVIRONMENT_INITIALIZER,
  inject,
  makeEnvironmentProviders,
  PLATFORM_ID,
  type EnvironmentProviders,
} from '@angular/core';
import { mountWaitKitDevTools, type WaitKitDevToolsOptions } from '@waitkit/devtools';

import { injectWaitKitController } from './provider';

export type { WaitKitDevToolsOptions, WaitKitDevToolsPosition } from '@waitkit/devtools';

/**
 * Mounts the floating devtools panel when the environment injector is created, and removes it
 * when that injector is destroyed. Mounts nothing outside the browser platform.
 */
export function provideWaitKitDevTools(options: WaitKitDevToolsOptions = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      // ENVIRONMENT_INITIALIZER (not provideEnvironmentInitializer) keeps Angular 17 and 18 working.
      provide: ENVIRONMENT_INITIALIZER,
      multi: true,
      useValue: () => {
        // Same check as isPlatformBrowser from @angular/common, without a second peer dependency.
        if (inject(PLATFORM_ID) !== 'browser') return;
        const handle = mountWaitKitDevTools(injectWaitKitController(), options);
        inject(DestroyRef).onDestroy(handle.destroy);
      },
    },
  ]);
}
