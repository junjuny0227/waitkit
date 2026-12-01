import { setupWaitKit, type WaitKitConfig, type WaitKitController } from '@waitkit/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  mountWaitKitDevTools,
  type WaitKitDevToolsHandle,
  type WaitKitDevToolsOptions,
} from '../src';

let controller: WaitKitController;
let mounted: WaitKitDevToolsHandle | undefined;
const config = {
  rules: [{ url: '/api/fast', delay: 0 }],
  scenarios: {
    slow: [{ url: '/api/*', delay: 100 }],
    broken: [{ url: '/api/*', error: { status: 503 } }],
    hang: [{ url: '/api/*', timeout: { ms: 50 } }],
    'delay then hang': [{ url: '/api/*', delay: 500, timeout: { ms: 500 } }],
    '<em>literal</em>': [],
  },
} satisfies WaitKitConfig;

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async () => new Response('network')),
  );
  controller = setupWaitKit(config);
});

afterEach(() => {
  mounted?.destroy();
  mounted = undefined;
  controller.dispose();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function mount(options?: WaitKitDevToolsOptions): WaitKitDevToolsHandle {
  mounted = mountWaitKitDevTools(controller, options);
  return mounted;
}

const host = () => document.querySelector('waitkit-devtools');
function panel(): ShadowRoot {
  const root = host()?.shadowRoot;
  if (!root) throw new Error('devtools host not mounted');
  return root;
}

function button(selector: string): HTMLButtonElement {
  const node = panel().querySelector<HTMLButtonElement>(selector);
  if (!node) throw new Error(`button not found: ${selector}`);
  return node;
}

const rows = () => [...panel().querySelectorAll<HTMLLIElement>('li')];
const texts = () => rows().map((row) => row.textContent);

function keydown(init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { ...init, cancelable: true });
  window.dispatchEvent(event);
  return event;
}

const defaultShortcut = { code: 'KeyW', altKey: true, shiftKey: true };

describe('mountWaitKitDevTools', () => {
  it('mounts an open shadow root on the body and removes the host on destroy', () => {
    const handle = mount();
    expect(host()?.parentElement).toBe(document.body);
    expect(panel().querySelector('style')?.textContent).toContain('--wk-surface');
    expect(panel().querySelector('aside')?.getAttribute('aria-label')).toBe('Waitkit devtools');
    expect(button('.icon-button').getAttribute('aria-controls')).toBe(
      panel().querySelector('.panel')?.id,
    );
    expect(panel().querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(2);
    handle.destroy();
    expect(host()).toBeNull();
  });

  it('switches simulation on and off and explains the off state', () => {
    mount();
    const toggle = button('[role="switch"]');
    expect(toggle.textContent).toBe('Simulate');
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    toggle.click();
    expect(controller.getState().enabled).toBe(false);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(panel().querySelector('.notice')?.textContent).toBe(
      'Simulation is off. Requests go straight to the network.',
    );
    toggle.click();
    expect(controller.getState().enabled).toBe(true);
    expect(panel().querySelector('.notice')).toBeNull();
  });

  it('switches scenarios and back to the base rules', () => {
    mount();
    const group = panel().querySelector('[role="group"]');
    expect(panel().getElementById(group?.getAttribute('aria-labelledby') ?? '')?.textContent).toBe(
      'Scenario',
    );
    expect([...panel().querySelectorAll('.chip')].map((chip) => chip.textContent)).toEqual([
      'base',
      'slow',
      'broken',
      'hang',
      'delay then hang',
      '<em>literal</em>',
    ]);
    const broken = button('.chip:nth-child(3)');
    broken.click();
    expect(controller.getState().scenario).toBe('broken');
    expect(broken.getAttribute('aria-pressed')).toBe('true');
    button('.chip:first-child').click();
    expect(controller.getState().scenario).toBeUndefined();
  });

  it('reflects scenario changes made outside the panel', () => {
    mount();
    controller.setScenario('slow');
    expect(button('.chip:nth-child(2)').getAttribute('aria-pressed')).toBe('true');
  });

  it('shows waiting requests with remaining time, then how each one ended', async () => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'],
    });
    mount();
    expect(panel().querySelector('.empty')?.textContent).toContain('No simulated requests yet.');
    controller.setScenario('slow');
    const pending = fetch('/api/posts?page=2', { method: 'POST' });
    expect(texts()).toEqual(['POST/api/posts?page=2waiting 100ms']);
    expect(panel().querySelector('.section:last-child .label')?.textContent).toBe(
      'Activity · 1 waiting',
    );
    await vi.advanceTimersByTimeAsync(100);
    await pending;
    expect(texts()).toEqual(['POST/api/posts?page=2+100ms']);

    controller.setScenario('broken');
    await fetch('/api/users');
    controller.setScenario('hang');
    const hanging = fetch('/api/hang').catch(() => undefined);
    expect(rows()[0]?.textContent).toBe('GET/api/hanghanging 50ms');
    await vi.advanceTimersByTimeAsync(50);
    await hanging;
    expect(texts()).toEqual([
      'GET/api/hangtimeout 50ms',
      'GET/api/users503',
      'POST/api/posts?page=2+100ms',
    ]);
    expect(rows()[0]?.title).toBe(new URL('/api/hang', document.baseURI).href);
    expect(panel().querySelector('[aria-live="polite"]')?.textContent).toBe(
      '3 simulated requests finished',
    );
    button('.text-button').click();
    expect(rows()).toHaveLength(0);
  });

  it('marks requests aborted while waiting', async () => {
    vi.useFakeTimers();
    mount();
    controller.setScenario('slow');
    const abort = new AbortController();
    const pending = fetch('/api/slow', { signal: abort.signal }).catch(() => undefined);
    abort.abort();
    await pending;
    expect(texts()).toEqual(['GET/api/slowaborted']);
  });

  it('keeps at most maxLogEntries entries', async () => {
    mount({ maxLogEntries: 2 });
    controller.setScenario('broken');
    for (const path of ['/api/1', '/api/2', '/api/3']) await fetch(path);
    expect(texts()).toEqual(['GET/api/3503', 'GET/api/2503']);
  });

  it('collapses to a launcher that shows state and remembers it', () => {
    const handle = mount();
    button('.icon-button').click();
    controller.setScenario('broken');
    expect(button('.launcher').getAttribute('aria-label')).toBe(
      'Open Waitkit devtools (on, scenario broken)',
    );
    expect(panel().querySelector('[role="switch"]')).toBeNull();
    expect(localStorage.getItem('waitkit:devtools:open')).toBe('false');
    handle.destroy();
    mount({ defaultOpen: true });
    button('.launcher').click();
    expect(button('[role="switch"]')).toBeTruthy();
    expect(localStorage.getItem('waitkit:devtools:open')).toBe('true');
  });

  it('toggles with the keyboard shortcut and requires exact modifiers', () => {
    mount({ shortcut: 'alt+shift+w' });
    expect(keydown(defaultShortcut).defaultPrevented).toBe(true);
    expect(button('.launcher')).toBeTruthy();
    expect(keydown({ code: 'KeyW', altKey: true }).defaultPrevented).toBe(false);
    expect(panel().querySelector('[role="switch"]')).toBeNull();
    keydown(defaultShortcut);
    expect(button('[role="switch"]')).toBeTruthy();
  });

  it('applies the chosen theme and position', () => {
    mount({ theme: 'light', position: 'top-left' });
    const aside = panel().querySelector('aside');
    expect(aside?.dataset.theme).toBe('light');
    expect(aside?.dataset.position).toBe('top-left');
  });

  it('renders nothing once the controller is disposed', () => {
    mount();
    controller.dispose();
    expect(host()).toBeNull();
    mountWaitKitDevTools(controller).destroy();
    expect(host()).toBeNull();
  });

  it('uses one 100 ms clock for countdown and progress, retaining the focused scenario chip', async () => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'],
    });
    mount();
    controller.setScenario('delay then hang');
    const chip = button('.chip:nth-child(5)');
    chip.focus();
    const hanging = fetch('/api/hang').catch(() => undefined);
    expect(rows()[0]?.querySelector<HTMLElement>('.bar-fill')?.style.transform).toBe('scaleX(0)');
    await vi.advanceTimersByTimeAsync(99);
    expect(texts()).toEqual(['GET/api/hangwaiting 500ms']);
    await vi.advanceTimersByTimeAsync(1);
    expect(texts()).toEqual(['GET/api/hangwaiting 400ms']);
    expect(rows()[0]?.querySelector<HTMLElement>('.bar-fill')?.style.transform).toBe('scaleX(0.2)');
    expect(panel().activeElement).toBe(chip);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    await vi.advanceTimersByTimeAsync(400);
    expect(texts()).toEqual(['GET/api/hanghanging 500ms']);
    expect(rows()[0]?.querySelector('.bar')?.getAttribute('data-tone')).toBe('timeout');
    await vi.advanceTimersByTimeAsync(500);
    await hanging;
    expect(rows()[0]?.querySelector('.bar')).toBeNull();
    expect(panel().activeElement).toBe(chip);
  });

  it('tracks requests while collapsed and renders app strings as text', async () => {
    vi.useFakeTimers();
    mount({ defaultOpen: false });
    controller.setScenario('slow');
    const pending = fetch('/api/<em>?a=1&b=2');
    expect(button('.launcher').querySelector('.count')?.textContent).toBe('1');
    await vi.advanceTimersByTimeAsync(100);
    await pending;
    controller.setScenario('<em>literal</em>');
    expect(panel().querySelector('.launcher-scenario')?.textContent).toBe('<em>literal</em>');
    button('.launcher').click();
    expect(panel().querySelector('em')).toBeNull();
    expect(panel().querySelector('.path')?.textContent).toBe('/api/%3Cem%3E?a=1&b=2');
  });

  it('applies updated options without resetting open state or activity', async () => {
    const handle = mount({ defaultOpen: false, maxLogEntries: 3 });
    controller.setScenario('broken');
    await fetch('/api/1');
    await fetch('/api/2');
    handle.update({
      theme: 'light',
      position: 'bottom-left',
      maxLogEntries: 1,
      defaultOpen: true,
      shortcut: 'Cmd+K',
    });
    const aside = panel().querySelector('aside');
    expect(aside?.dataset.theme).toBe('light');
    expect(aside?.dataset.position).toBe('bottom-left');
    expect(button('.launcher')).toBeTruthy();
    expect(keydown(defaultShortcut).defaultPrevented).toBe(false);
    expect(keydown({ code: 'KeyK', metaKey: true }).defaultPrevented).toBe(true);
    expect(button('.icon-button').title).toBe('Collapse (Cmd+K)');
    expect(texts()).toEqual(['GET/api/2503']);
    await fetch('/api/3');
    expect(texts()).toEqual(['GET/api/3503']);
    handle.update({ shortcut: false });
    expect(button('.icon-button').hasAttribute('title')).toBe(false);
    expect(keydown({ code: 'KeyK', metaKey: true }).defaultPrevented).toBe(false);
    expect(texts()).toEqual(['GET/api/3503']);
  });

  it('follows the system color scheme and detaches its media listener on update', () => {
    const media = Object.assign(new EventTarget(), { matches: true });
    const matchMedia = vi.fn(() => media);
    vi.stubGlobal('matchMedia', matchMedia);
    const handle = mount({ theme: 'system' });
    const aside = panel().querySelector('aside');
    expect(matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: light)');
    expect(aside?.dataset.theme).toBe('system');
    expect(aside?.style.colorScheme).toBe('light');
    media.matches = false;
    media.dispatchEvent(new Event('change'));
    expect(aside?.style.colorScheme).toBe('dark');
    handle.update({ theme: 'light' });
    media.dispatchEvent(new Event('change'));
    expect(aside?.style.colorScheme).toBe('');
  });

  it('releases subscriptions, DOM listeners and the clock on destroy', async () => {
    vi.useFakeTimers();
    const unsubscribes: (() => void)[] = [];
    const on = controller.on;
    const subscribed = vi.spyOn(controller, 'on').mockImplementation((type, listener) => {
      const unsubscribe = vi.fn(on(type, listener));
      unsubscribes.push(unsubscribe);
      return unsubscribe;
    });
    controller.setScenario('slow');
    const handle = mount();
    const root = panel();
    const toggle = button('[role="switch"]');
    const abort = new AbortController();
    const pending = fetch('/api/wait', { signal: abort.signal }).catch(() => undefined);
    const timerCount = vi.getTimerCount();
    handle.destroy();
    handle.destroy();
    expect(host()).toBeNull();
    expect(vi.getTimerCount()).toBe(timerCount - 1);
    expect(subscribed.mock.calls.map(([type]) => type)).toEqual(
      expect.arrayContaining(['match', 'delayEnd', 'settle', 'change']),
    );
    for (const unsubscribe of unsubscribes) expect(unsubscribe).toHaveBeenCalledTimes(1);
    const markup = root.innerHTML;
    expect(keydown(defaultShortcut).defaultPrevented).toBe(false);
    toggle.click();
    expect(controller.getState().enabled).toBe(true);
    controller.setScenario('broken');
    abort.abort();
    await pending;
    await fetch('/api/after');
    await vi.advanceTimersByTimeAsync(100);
    handle.update({ theme: 'light' });
    expect(root.innerHTML).toBe(markup);
    expect(host()).toBeNull();
  });
});
