import {
  assertInInjectionContext,
  inject,
  InjectionToken,
  makeEnvironmentProviders,
  type EnvironmentProviders,
} from '@angular/core';
import type { WaitKitController } from '@waitkit/core';

/** Injection token that holds the Waitkit controller. */
export const WAIT_KIT_CONTROLLER: InjectionToken<WaitKitController> =
  new InjectionToken<WaitKitController>('WAIT_KIT_CONTROLLER');

/** Provides a controller to an application or any environment injector. */
export function provideWaitKit(controller: WaitKitController): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: WAIT_KIT_CONTROLLER, useValue: controller }]);
}

/** Returns the provided controller. Call it in an injection context. */
export function injectWaitKitController(): WaitKitController {
  assertInInjectionContext(injectWaitKitController);
  const controller = inject(WAIT_KIT_CONTROLLER, { optional: true });
  if (controller === null) {
    throw new Error(
      'No Waitkit controller found. Add provideWaitKit(controller) to the application providers.',
    );
  }
  return controller;
}
