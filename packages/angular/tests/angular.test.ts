import {
  createEnvironmentInjector,
  type EnvironmentInjector,
  Injector,
  isSignal,
  PLATFORM_ID,
  type EnvironmentProviders,
  type Provider,
} from '@angular/core';
import { setupWaitKit, type WaitKitController } from '@waitkit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  injectWaitKit,
  injectWaitKitController,
  injectWaitKitEvent,
  provideWaitKit,
  provideWaitKitDevTools,
  WAIT_KIT_CONTROLLER,
  type InjectWaitKitResult,
  type WaitKitDevToolsOptions,
  type WaitKitDevToolsPosition,
} from '../src';

let controller: WaitKitController;
const injectors: EnvironmentInjector[] = [];

function createInjector(
  providers: Array<Provider | EnvironmentProviders>,
  platform = 'browser',
): EnvironmentInjector {
  // A standalone root with no TestBed and no compiler. Angular's own roots use the null
  // injector as parent; the cast is needed because EnvironmentInjector does not extend Injector.
  const injector = createEnvironmentInjector(
    [{ provide: PLATFORM_ID, useValue: platform }, ...providers],
    // oxlint-disable-next-line typescript/no-unsafe-class-instance-assignment
    Injector.NULL as EnvironmentInjector,
  );
  injectors.push(injector);
  return injector;
}

function devtoolsHosts(): number {
  return document.querySelectorAll('waitkit-devtools').length;
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async () => new Response('network')),
  );
  controller = setupWaitKit({ rules: [], scenarios: { slow: [{ url: '/api/*', delay: 100 }] } });
});

afterEach(() => {
  for (const injector of injectors.splice(0)) {
    try {
      injector.destroy();
    } catch {
      // Already destroyed by the test.
    }
  }
  controller.dispose();
  document.body.replaceChildren();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('controller injection', () => {
  it('provides the controller under the public token', () => {
    const injector = createInjector([provideWaitKit(controller)]);
    expect(injector.get(WAIT_KIT_CONTROLLER)).toBe(controller);
    expect(injector.runInContext(injectWaitKitController)).toBe(controller);
  });

  it('throws a clear error when no controller is provided', () => {
    const injector = createInjector([]);
    expect(() => injector.runInContext(injectWaitKitController)).toThrow(
      'provideWaitKit(controller)',
    );
    expect(() => injector.runInContext(injectWaitKit)).toThrow('provideWaitKit(controller)');
  });

  it('throws outside an injection context', () => {
    expect(() => injectWaitKitController()).toThrow(/injection context/);
  });
});

describe('injectWaitKit', () => {
  it('exposes a readonly state signal that follows controller actions', () => {
    const injector = createInjector([provideWaitKit(controller)]);
    const result: InjectWaitKitResult = injector.runInContext(injectWaitKit);

    expect(isSignal(result.state)).toBe(true);
    expect('set' in result.state).toBe(false);
    expect(result.controller).toBe(controller);
    expect(result.scenarios).toEqual(['slow']);
    expect(result.state()).toBe(controller.getState());

    result.setScenario('slow');
    expect(result.state().scenario).toBe('slow');
    result.disable();
    expect(result.state().enabled).toBe(false);
    result.enable();
    result.resetScenario();
    expect(result.state()).toMatchObject({ enabled: true, scenario: undefined });

    // Changes made outside Angular reach the signal too.
    controller.setScenario('slow');
    expect(result.state()).toBe(controller.getState());
  });

  it('stops following the controller after the injector is destroyed', () => {
    const injector = createInjector([provideWaitKit(controller)]);
    const { state } = injector.runInContext(injectWaitKit);
    injector.destroy();

    controller.setScenario('slow');
    expect(state().scenario).toBeUndefined();
  });
});

describe('injectWaitKitEvent', () => {
  it('calls the listener until the injector is destroyed', () => {
    const injector = createInjector([provideWaitKit(controller)]);
    const listener = vi.fn();
    injector.runInContext(() => injectWaitKitEvent('change', listener));

    controller.setScenario('slow');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]?.[0]).toMatchObject({ current: { scenario: 'slow' } });

    injector.destroy();
    controller.resetScenario();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('provideWaitKitDevTools', () => {
  it('mounts the panel on the browser platform and removes it on injector destroy', () => {
    const position: WaitKitDevToolsPosition = 'top-left';
    const options: WaitKitDevToolsOptions = { position, defaultOpen: false };
    const injector = createInjector([provideWaitKit(controller), provideWaitKitDevTools(options)]);

    expect(devtoolsHosts()).toBe(1);
    const aside = document.querySelector('waitkit-devtools')?.shadowRoot?.querySelector('aside');
    expect(aside?.dataset.position).toBe('top-left');
    expect(aside?.querySelector('button')?.getAttribute('aria-label')).toContain(
      'Open Waitkit devtools',
    );

    injector.destroy();
    expect(devtoolsHosts()).toBe(0);
  });

  it('mounts nothing on the server platform', () => {
    createInjector([provideWaitKit(controller), provideWaitKitDevTools()], 'server');
    expect(devtoolsHosts()).toBe(0);
  });

  it('requires a provided controller', () => {
    expect(() => createInjector([provideWaitKitDevTools()])).toThrow('provideWaitKit(controller)');
    expect(devtoolsHosts()).toBe(0);
  });
});
