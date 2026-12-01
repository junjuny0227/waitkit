import { mount } from '@vue/test-utils';
import { setupWaitKit, type WaitKitController } from '@waitkit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, effectScope, h, inject, isReadonly, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';

import {
  provideWaitKit,
  useWaitKit,
  useWaitKitController,
  useWaitKitEvent,
  WaitKitDevTools,
  WaitKitKey,
  waitKitPlugin,
  type UseWaitKitResult,
  type WaitKitDevToolsPosition,
  type WaitKitDevToolsProps,
} from '../src';

let controller: WaitKitController;

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async () => new Response('network')),
  );
  controller = setupWaitKit({ rules: [], scenarios: { slow: [{ url: '/api/*', delay: 100 }] } });
});

afterEach(() => {
  controller.dispose();
  localStorage.clear();
  vi.unstubAllGlobals();
});

let injected: { key: WaitKitController | undefined; composable: WaitKitController } | undefined;

const Consumer = defineComponent(function Consumer() {
  injected = { key: inject(WaitKitKey), composable: useWaitKitController() };
  return () => h('span', 'injected');
});

function expectInjected(): void {
  expect(injected?.key).toBe(controller);
  expect(injected?.composable).toBe(controller);
}

describe('controller injection', () => {
  beforeEach(() => {
    injected = undefined;
  });

  it('throws a clear error when no provider is available', () => {
    const Unprovided = defineComponent(function Unprovided() {
      useWaitKitController();
      return () => null;
    });
    expect(() => mount(Unprovided)).toThrow('waitKitPlugin() or provideWaitKit()');
    expect(() => useWaitKitController()).toThrow('waitKitPlugin() or provideWaitKit()');
  });

  it('provides the controller under the public key when installed as a plugin', () => {
    const wrapper = mount(Consumer, { global: { plugins: [waitKitPlugin(controller)] } });
    expect(wrapper.text()).toBe('injected');
    expectInjected();
    wrapper.unmount();
  });

  it('provides the controller under the same key to child components', () => {
    const Provider = defineComponent(function Provider() {
      provideWaitKit(controller);
      return () => h(Consumer);
    });
    const wrapper = mount(Provider);
    expect(wrapper.text()).toBe('injected');
    expectInjected();
    wrapper.unmount();
  });
});

describe('useWaitKit', () => {
  it('renders the latest readonly state after actions and external changes', async () => {
    let result: UseWaitKitResult | undefined;
    const View = defineComponent(function View() {
      const current = useWaitKit();
      result = current;
      const { state, enable, disable, setScenario, resetScenario } = current;
      return () =>
        h('div', [
          h(
            'output',
            `${state.value.enabled}:${state.value.scenario ?? 'base'}:${state.value.disposed}`,
          ),
          h('button', { onClick: disable }, 'Disable'),
          h('button', { onClick: enable }, 'Enable'),
          h('button', { onClick: () => setScenario('slow') }, 'Slow'),
          h('button', { onClick: resetScenario }, 'Reset'),
        ]);
    });
    const wrapper = mount(View, { global: { plugins: [waitKitPlugin(controller)] } });
    expect(isReadonly(result?.state)).toBe(true);
    expect(Object.isFrozen(result?.state.value)).toBe(true);
    expect(result?.scenarios).toEqual(['slow']);
    expect(result?.controller).toBe(controller);
    const output = wrapper.get('output');
    const [disable, enable, slow, reset] = wrapper.findAll('button');
    expect(output.text()).toBe('true:base:false');
    await disable?.trigger('click');
    expect(output.text()).toBe('false:base:false');
    await enable?.trigger('click');
    expect(output.text()).toBe('true:base:false');
    await slow?.trigger('click');
    expect(output.text()).toBe('true:slow:false');
    await reset?.trigger('click');
    expect(output.text()).toBe('true:base:false');
    controller.dispose();
    await nextTick();
    expect(output.text()).toBe('false:base:true');
    wrapper.unmount();
  });

  it('stops tracking controller changes when its effect scope stops', () => {
    const scope = effectScope();
    let result: UseWaitKitResult | undefined;
    const View = defineComponent(function View() {
      result = scope.run(useWaitKit);
      return () => null;
    });
    const wrapper = mount(View, { global: { plugins: [waitKitPlugin(controller)] } });
    const state = result?.state;
    expect(state?.value.enabled).toBe(true);
    scope.stop();
    controller.disable();
    expect(state?.value.enabled).toBe(true);
    wrapper.unmount();
  });
});

it('receives controller events only until the component unmounts', async () => {
  const urls: string[] = [];
  const View = defineComponent(function View() {
    useWaitKitEvent('request', ({ url }) => urls.push(new URL(url).pathname));
    return () => null;
  });
  const wrapper = mount(View, { global: { plugins: [waitKitPlugin(controller)] } });
  await fetch('/before');
  wrapper.unmount();
  await fetch('/after');
  expect(urls).toEqual(['/before']);
});

describe('WaitKitDevTools', () => {
  it('mounts the shared panel, updates it in place, and removes it on unmount', async () => {
    const position: WaitKitDevToolsPosition = 'top-left';
    const props: WaitKitDevToolsProps = { position, defaultOpen: false, shortcut: false };
    const wrapper = mount(WaitKitDevTools, {
      props,
      global: { plugins: [waitKitPlugin(controller)] },
    });
    const host = document.querySelector('waitkit-devtools');
    const aside = host?.shadowRoot?.querySelector('aside');
    expect(aside?.dataset.position).toBe(position);
    expect(aside?.querySelector('.launcher')).not.toBeNull();
    await wrapper.setProps({ theme: 'light', position: 'bottom-left' });
    expect(document.querySelector('waitkit-devtools')).toBe(host);
    expect(aside?.dataset.position).toBe('bottom-left');
    expect(aside?.dataset.theme).toBe('light');
    expect(aside?.querySelector('.launcher')).not.toBeNull();
    wrapper.unmount();
    expect(document.querySelector('waitkit-devtools')).toBeNull();
    expect(controller.getState().disposed).toBe(false);
  });

  it('leaves omitted props to the panel defaults', async () => {
    const wrapper = mount(WaitKitDevTools, { global: { plugins: [waitKitPlugin(controller)] } });
    const aside = document.querySelector('waitkit-devtools')?.shadowRoot?.querySelector('aside');
    expect(aside?.dataset.position).toBe('bottom-right');
    expect(aside?.dataset.theme).toBe('dark');
    expect(aside?.querySelector('.panel')).not.toBeNull();
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'KeyW', altKey: true, shiftKey: true }),
    );
    await nextTick();
    expect(aside?.querySelector('.launcher')).not.toBeNull();
    wrapper.unmount();
  });

  it('renders only a placeholder with the Vue server renderer', async () => {
    const app = createSSRApp(
      defineComponent({
        setup: () => () => h('main', [h(WaitKitDevTools), 'App']),
      }),
    );
    app.use(waitKitPlugin(controller));
    const html = await renderToString(app);
    expect(html).toBe('<main><!---->App</main>');
    expect(document.querySelector('waitkit-devtools')).toBeNull();
  });
});
