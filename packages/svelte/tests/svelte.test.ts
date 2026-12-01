import { setupWaitKit, type WaitKitController, type WaitKitState } from '@waitkit/core';
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createWaitKitStore,
  getWaitKitController,
  setWaitKitController,
  waitKitDevTools,
  type WaitKitDevToolsParameters,
  type WaitKitStore,
} from '../src';

let controller: WaitKitController;

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(new Response('network')));
  controller = setupWaitKit({ rules: [], scenarios: { slow: [], broken: [] } });
});

afterEach(() => {
  controller.dispose();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('createWaitKitStore', () => {
  it('emits the initial controller state and updates from store actions and the controller', () => {
    const store: WaitKitStore = createWaitKitStore(controller);
    const receive = vi.fn<(state: WaitKitState) => void>();
    const unsubscribe = store.subscribe(receive);

    expect(store.controller).toBe(controller);
    expect(store.scenarios).toEqual(['slow', 'broken']);
    expect(receive).toHaveBeenCalledExactlyOnceWith(controller.getState());

    store.disable();
    store.setScenario('slow');
    store.enable();
    store.resetScenario();
    controller.setScenario('broken');
    controller.dispose();

    expect(receive.mock.calls.map(([state]) => state)).toEqual([
      { enabled: true, scenario: undefined, disposed: false },
      { enabled: false, scenario: undefined, disposed: false },
      { enabled: false, scenario: 'slow', disposed: false },
      { enabled: true, scenario: 'slow', disposed: false },
      { enabled: true, scenario: undefined, disposed: false },
      { enabled: true, scenario: 'broken', disposed: false },
      { enabled: false, scenario: 'broken', disposed: true },
    ]);
    unsubscribe();
  });

  it('shares one listener, releases it after the last unsubscribe, and refreshes on resubscribe', () => {
    const on = controller.on;
    const release = vi.fn<() => void>();
    const subscribe = vi.spyOn(controller, 'on').mockImplementation((type, listener) => {
      const off = on(type, listener);
      return () => {
        off();
        release();
      };
    });
    const store = createWaitKitStore(controller);
    const receive = vi.fn<(state: WaitKitState) => void>();

    expect(subscribe).not.toHaveBeenCalled();
    controller.disable();

    const first = store.subscribe(receive);
    const last = store.subscribe(() => {});
    expect(receive).toHaveBeenCalledExactlyOnceWith(controller.getState());
    expect(subscribe).toHaveBeenCalledExactlyOnceWith('change', expect.any(Function));

    first();
    expect(release).not.toHaveBeenCalled();
    last();
    expect(release).toHaveBeenCalledOnce();

    controller.enable();
    const next = store.subscribe(receive);
    expect(subscribe).toHaveBeenCalledTimes(2);
    expect(receive).toHaveBeenLastCalledWith(controller.getState());
    next();
    expect(release).toHaveBeenCalledTimes(2);
  });
});

// The public SSR renderer creates a real Svelte context for these plain TS components.
function componentWithController() {
  setWaitKitController(controller);
  expect(getWaitKitController()).toBe(controller);
  return {};
}

function componentWithoutController() {
  getWaitKitController();
  return {};
}

describe('controller context', () => {
  it('sets and reads the controller during component initialization', () => {
    expect(render(componentWithController).body).toBeTypeOf('string');
  });

  it('explains how to provide a controller when none was set', () => {
    expect(() => render(componentWithoutController).body).toThrow(
      'setWaitKitController(controller)',
    );
  });

  it('gives a clear error outside component initialization', () => {
    expect(() => getWaitKitController()).toThrow('component initialization');
  });
});

describe('waitKitDevTools', () => {
  it('mounts to the body, updates options in place, and destroys the panel without disposing core', () => {
    const node = document.createElement('div');
    const options: WaitKitDevToolsParameters = { controller, theme: 'light', position: 'top-left' };
    const action = waitKitDevTools(node, options);
    const host = document.querySelector('waitkit-devtools');
    const panel = host?.shadowRoot?.querySelector('aside');

    expect(host?.parentElement).toBe(document.body);
    expect(panel?.dataset.theme).toBe('light');
    expect(panel?.dataset.position).toBe('top-left');

    action.update({ controller, position: 'bottom-left' });
    expect(document.querySelector('waitkit-devtools')).toBe(host);
    expect(panel?.dataset.theme).toBe('dark');
    expect(panel?.dataset.position).toBe('bottom-left');

    action.destroy();
    expect(document.querySelector('waitkit-devtools')).toBeNull();
    expect(controller.getState().disposed).toBe(false);
  });

  it('remounts for a new controller and does not remount after destroy', () => {
    const action = waitKitDevTools(document.createElement('div'), { controller });
    controller = setupWaitKit({ rules: [], scenarios: { empty: [] } }, { enabled: false });

    action.update({ controller, theme: 'light' });
    const panel = document.querySelector('waitkit-devtools')?.shadowRoot;
    expect(panel?.querySelector('aside')?.dataset.theme).toBe('light');
    expect(panel?.querySelector('[role="switch"]')?.getAttribute('aria-checked')).toBe('false');

    action.destroy();
    action.update({ controller, theme: 'dark' });
    expect(document.querySelector('waitkit-devtools')).toBeNull();
  });
});
