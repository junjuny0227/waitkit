import type { WaitKitController, WaitKitState } from '@waitkit/core';

import { trackActivity } from './activity';
import { createActivityView } from './activity-view';
import { button, element, icon, text } from './dom';
import { DEVTOOLS_CSS } from './styles';

export type WaitKitDevToolsPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export interface WaitKitDevToolsOptions {
  /** Corner the panel sits in. Defaults to `'bottom-right'`. */
  position?: WaitKitDevToolsPosition;
  /** Open state on first render when nothing is stored yet. Defaults to true. */
  defaultOpen?: boolean;
  /** Number of requests kept in the activity list. Defaults to 20. */
  maxLogEntries?: number;
  /** Color theme. `'system'` follows `prefers-color-scheme`. Defaults to `'dark'`. */
  theme?: 'dark' | 'light' | 'system';
  /**
   * Keyboard shortcut that opens and closes the panel, written as modifiers plus a letter
   * (`'alt+shift+w'`). Pass `false` to disable. Defaults to `'alt+shift+w'`.
   */
  shortcut?: string | false;
}

export interface WaitKitDevToolsHandle {
  /** Replaces options using the same defaults as mount, without resetting activity or open state. */
  update: (options: WaitKitDevToolsOptions) => void;
  /** Removes the panel without disposing its controller. Safe to call more than once. */
  destroy: () => void;
}

const STORAGE_KEY = 'waitkit:devtools:open';

function readStoredOpen(fallback: boolean): boolean {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === null ? fallback : stored === 'true';
  } catch {
    return fallback;
  }
}

function storeOpen(open: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(open));
  } catch {
    // Storage can be unavailable (private mode, sandboxed iframes); the panel still works.
  }
}

function bindShortcut(
  shortcut: WaitKitDevToolsOptions['shortcut'],
  toggle: () => void,
): () => void {
  if (shortcut === false || shortcut === undefined) return () => {};
  const parts = shortcut.toLowerCase().split('+');
  const key = parts.pop();
  if (key === undefined || !/^[a-z]$/.test(key)) return () => {};
  const code = `Key${key.toUpperCase()}`;
  const alt = parts.includes('alt');
  const shift = parts.includes('shift');
  const ctrl = parts.includes('ctrl');
  const meta = parts.includes('meta') || parts.includes('cmd');
  const onKeyDown = (event: KeyboardEvent) => {
    if (
      event.code === code &&
      event.altKey === alt &&
      event.shiftKey === shift &&
      event.ctrlKey === ctrl &&
      event.metaKey === meta
    ) {
      event.preventDefault();
      toggle();
    }
  };
  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
}

function applyTheme(
  aside: HTMLElement,
  theme: NonNullable<WaitKitDevToolsOptions['theme']>,
): () => void {
  aside.dataset.theme = theme;
  aside.style.removeProperty('color-scheme');
  if (theme !== 'system' || typeof window.matchMedia !== 'function') return () => {};
  // Keep the original media-query palette; mirror the preference for native controls.
  const media = window.matchMedia('(prefers-color-scheme: light)');
  const sync = () => {
    aside.style.colorScheme = media.matches ? 'light' : 'dark';
  };
  sync();
  media.addEventListener('change', sync);
  return () => media.removeEventListener('change', sync);
}

interface ScenarioView {
  node: HTMLElement;
  render: (state: WaitKitState) => void;
}

function createScenarios(
  controller: WaitKitController,
  id: string,
  signal: AbortSignal,
): ScenarioView {
  const label = element('span', 'label', 'Scenario');
  label.id = id;
  const base = button('chip', 'base');
  base.title = 'Base rules, no scenario';
  base.addEventListener('click', () => controller.resetScenario(), { signal });
  const chips = element('div', 'chips', base);
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-labelledby', id);
  const options = controller.scenarios.map((name) => {
    const chip = button('chip');
    text(chip, name);
    chip.addEventListener('click', () => controller.setScenario(name), { signal });
    chips.append(chip);
    return { name, chip };
  });
  const node = element('section', 'section', element('div', 'section-head', label), chips);
  node.setAttribute('aria-labelledby', id);
  return {
    node,
    render(state) {
      chips.dataset.off = String(!state.enabled);
      base.setAttribute('aria-pressed', String(state.scenario === undefined));
      for (const { name, chip } of options)
        chip.setAttribute('aria-pressed', String(state.scenario === name));
    },
  };
}

let nextPanelId = 0;

/** Mounts a development-only floating panel in an open shadow root on `document.body`. */
export function mountWaitKitDevTools(
  controller: WaitKitController,
  options: WaitKitDevToolsOptions = {},
): WaitKitDevToolsHandle {
  if (typeof document === 'undefined' || controller.getState().disposed) {
    return { update() {}, destroy() {} };
  }

  const host = document.createElement('waitkit-devtools');
  const shadow = host.attachShadow({ mode: 'open' });
  const css = element('style', '', DEVTOOLS_CSS);
  const aside = element('aside', 'wk');
  aside.setAttribute('aria-label', 'Waitkit devtools');
  shadow.append(css, aside);
  const id = `waitkit-devtools-${++nextPanelId}`;
  const listeners = new AbortController();
  const { signal } = listeners;
  let open = readStoredOpen(options.defaultOpen ?? true);
  let destroyed = false;
  let clock: ReturnType<typeof setInterval> | undefined;

  const dot = element('span', 'dot');
  const scenarioTitle = element('span', 'launcher-scenario');
  const count = element('span', 'count');
  const launcher = button(
    'launcher',
    dot,
    element('span', 'launcher-title', 'Waitkit'),
    scenarioTitle,
  );
  launcher.setAttribute('aria-expanded', 'false');
  launcher.setAttribute('aria-controls', id);
  launcher.addEventListener('click', () => setOpen(true), { signal });

  const track = element('span', 'switch-track', element('span', 'switch-thumb'));
  track.setAttribute('aria-hidden', 'true');
  const toggle = button('switch', element('span', '', 'Simulate'), track);
  toggle.setAttribute('role', 'switch');
  toggle.addEventListener(
    'click',
    () => {
      if (controller.getState().enabled) controller.disable();
      else controller.enable();
    },
    { signal },
  );
  const collapse = button('icon-button', icon('chevron'));
  collapse.setAttribute('aria-expanded', 'true');
  collapse.setAttribute('aria-controls', id);
  collapse.setAttribute('aria-label', 'Collapse Waitkit devtools');
  collapse.addEventListener('click', () => setOpen(false), { signal });
  const header = element(
    'div',
    'header',
    element('span', 'logo', icon('logo')),
    element('span', 'title', 'Waitkit'),
    element('span', 'spacer'),
    toggle,
    collapse,
  );
  const notice = element(
    'p',
    'notice',
    icon('info'),
    element('span', '', 'Simulation is off. Requests go straight to the network.'),
  );
  const panel = element('div', 'panel', header);
  panel.id = id;
  const scenarios =
    controller.scenarios.length > 0
      ? createScenarios(controller, `${id}-scenario`, signal)
      : undefined;
  if (scenarios) panel.append(scenarios.node);
  const activityView = createActivityView(`${id}-activity`, () => activity.clear(), signal);
  panel.append(activityView.node);
  const activity = trackActivity(controller, options.maxLogEntries ?? 20, render);

  function stopClock(): void {
    if (clock === undefined) return;
    clearInterval(clock);
    clock = undefined;
  }

  function render(): void {
    const state = controller.getState();
    const { enabled, scenario } = state;
    const waiting = activity.entries.filter((entry) => entry.phase !== 'done').length;
    if (open) {
      toggle.setAttribute('aria-checked', String(enabled));
      if (enabled) notice.remove();
      else if (notice.parentNode === null) header.after(notice);
      scenarios?.render(state);
      activityView.render(activity.entries, waiting);
      if (panel.parentNode === null) aside.replaceChildren(panel);
    } else {
      const label = scenario ?? 'base';
      launcher.setAttribute(
        'aria-label',
        `Open Waitkit devtools (${enabled ? 'on' : 'off'}, scenario ${label})`,
      );
      dot.dataset.on = String(enabled);
      text(scenarioTitle, label);
      if (waiting > 0) {
        text(count, String(waiting));
        if (count.parentNode === null) launcher.append(count);
      } else count.remove();
      if (launcher.parentNode === null) aside.replaceChildren(launcher);
    }

    if (!open || waiting === 0) stopClock();
    else clock ??= setInterval(() => activityView.tick(performance.now()), 100);
  }

  function setOpen(next: boolean): void {
    open = next;
    storeOpen(next);
    render();
    if (next) activityView.tick(performance.now());
  }

  const unsubscribe = controller.on('change', ({ current }) => {
    if (current.disposed) destroy();
    else render();
  });
  const toggleOpen = () => setOpen(!open);
  let currentTheme: WaitKitDevToolsOptions['theme'];
  let currentShortcut: WaitKitDevToolsOptions['shortcut'];
  let unbindTheme: (() => void) | undefined;
  let unbindShortcut: (() => void) | undefined;

  function update(next: WaitKitDevToolsOptions): void {
    if (destroyed) return;
    const {
      position = 'bottom-right',
      theme = 'dark',
      shortcut = 'alt+shift+w',
      maxLogEntries = 20,
    } = next;
    aside.dataset.position = position;
    if (currentTheme !== theme) {
      unbindTheme?.();
      unbindTheme = applyTheme(aside, theme);
      currentTheme = theme;
    }
    if (currentShortcut !== shortcut) {
      unbindShortcut?.();
      unbindShortcut = bindShortcut(shortcut, toggleOpen);
      currentShortcut = shortcut;
    }
    if (shortcut === false) collapse.removeAttribute('title');
    else collapse.title = `Collapse (${shortcut})`;
    activity.setLimit(maxLogEntries);
    render();
  }

  function destroy(): void {
    if (destroyed) return;
    destroyed = true;
    host.remove();
    listeners.abort();
    unbindTheme?.();
    unbindShortcut?.();
    unsubscribe();
    activity.destroy();
    stopClock();
    activityView.destroy();
  }

  update(options);
  document.body.append(host);
  return { update, destroy };
}
