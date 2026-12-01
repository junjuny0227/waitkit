import { defineConfig, setupWaitKit, WaitKitTimeoutError } from '@waitkit/core';
import { mountWaitKitDevTools } from '@waitkit/devtools';

import { configSnippet, frameworkSnippets, installCommands, packages } from './content';
import { renderCode } from './highlight';

import './styles.css';

// The page demos itself, so simulation stays on in production builds here, unlike in an app.
const dataUrl = `${import.meta.env.BASE_URL}data/*`;
const waitkit = setupWaitKit(
  defineConfig({
    scenarios: {
      'slow-network': [{ url: dataUrl, delay: [1200, 2400] }],
      'server-error': [
        { url: dataUrl, error: { status: 500, statusText: 'Internal Server Error' } },
      ],
      flaky: [{ url: dataUrl, delay: 400, error: { rate: 0.5, status: 503 } }],
      timeout: [{ url: dataUrl, timeout: { ms: 3000 } }],
    },
    scenario: 'slow-network',
  }),
);

mountWaitKitDevTools(waitkit, {
  defaultOpen: window.matchMedia('(min-width: 960px)').matches,
  shortcut: 'alt+shift+w',
});

function byId<T extends HTMLElement>(id: string, type: { new (): T; prototype: T }): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`Missing #${id}`);
  return found;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// --- Scenario picker ------------------------------------------------------------------------

const picker = document.querySelector<HTMLElement>('.scenario-picker');
for (const name of waitkit.scenarios) {
  const button = el('button', 'pick', name);
  button.type = 'button';
  button.dataset.scenario = name;
  picker?.append(button);
}

function syncPicker(): void {
  const { scenario, enabled } = waitkit.getState();
  const active = enabled ? (scenario ?? '') : '';
  for (const button of picker?.querySelectorAll<HTMLButtonElement>('.pick') ?? []) {
    button.setAttribute('aria-pressed', String(button.dataset.scenario === active));
  }
}

picker?.addEventListener('click', (event) => {
  const button =
    event.target instanceof Element ? event.target.closest<HTMLButtonElement>('.pick') : null;
  if (button === null) return;
  const name = button.dataset.scenario ?? '';
  if (name === '') {
    waitkit.resetScenario();
  } else {
    waitkit.enable();
    waitkit.setScenario(name);
  }
  void loadTeam();
});

waitkit.on('change', syncPicker);
syncPicker();

// --- Demo request ---------------------------------------------------------------------------

interface Member {
  name: string;
  role: string;
}

function isMemberList(value: unknown): value is Member[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item: unknown) =>
        typeof item === 'object' &&
        item !== null &&
        'name' in item &&
        typeof item.name === 'string' &&
        'role' in item &&
        typeof item.role === 'string',
    )
  );
}

const teamBody = byId('team-body', HTMLDivElement);
let current: AbortController | undefined;

function showLoading(): () => void {
  const rows = el('ul', 'skeleton');
  rows.setAttribute('aria-hidden', 'true');
  for (let index = 0; index < 4; index += 1) rows.append(el('li', 'skeleton-row'));
  const status = el('p', 'team-status', 'Loading… 0.0s');
  teamBody.replaceChildren(status, rows);
  const started = performance.now();
  const timer = setInterval(() => {
    status.textContent = `Loading… ${((performance.now() - started) / 1000).toFixed(1)}s`;
  }, 100);
  return () => clearInterval(timer);
}

function showMembers(members: readonly Member[], ms: number): void {
  const list = el('ul', 'members');
  for (const member of members) {
    const item = el('li', 'member');
    item.append(el('span', 'member-name', member.name), el('span', 'member-role', member.role));
    list.append(item);
  }
  teamBody.replaceChildren(el('p', 'team-status ok', `Loaded in ${(ms / 1000).toFixed(1)}s`), list);
}

function showProblem(title: string, detail: string): void {
  const box = el('div', 'problem');
  box.setAttribute('role', 'alert');
  box.append(el('strong', '', title), el('span', '', detail));
  teamBody.replaceChildren(box);
}

async function loadTeam(): Promise<void> {
  current?.abort();
  const controller = new AbortController();
  current = controller;
  const stop = showLoading();
  const started = performance.now();

  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/team.json`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!response.ok) {
      showProblem(
        `${response.status} ${response.statusText || 'Error'}`,
        'The server answered with an error. Try again.',
      );
      return;
    }
    const members: unknown = await response.json();
    if (!isMemberList(members)) {
      showProblem('Unexpected response', 'The data did not have the expected shape.');
      return;
    }
    showMembers(members, performance.now() - started);
  } catch (error) {
    if (controller.signal.aborted) return;
    const timedOut = error instanceof WaitKitTimeoutError;
    showProblem(
      timedOut ? 'Request timed out' : 'Request failed',
      timedOut ? 'No response after 3 seconds.' : String(error),
    );
  } finally {
    stop();
  }
}

byId('reload', HTMLButtonElement).addEventListener('click', () => void loadTeam());
void loadTeam();

// --- Code samples ---------------------------------------------------------------------------

const configBlock = document.querySelector<HTMLElement>('[data-snippet="config"]');
if (configBlock !== null) renderCode(configBlock, configSnippet);

const frameworkCode = byId('framework-code', HTMLPreElement);
const installCommand = byId('install-cmd', HTMLElement);
const tabs = [...document.querySelectorAll<HTMLButtonElement>('[data-tab]')];

function selectTab(name: string): void {
  for (const tab of tabs) {
    const selected = tab.dataset.tab === name;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  renderCode(frameworkCode, frameworkSnippets[name] ?? '');
  installCommand.textContent = installCommands[name] ?? installCommands.react ?? '';
}

for (const [index, tab] of tabs.entries()) {
  tab.addEventListener('click', () => selectTab(tab.dataset.tab ?? 'react'));
  tab.addEventListener('keydown', (event) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    const next = tabs[(index + step + tabs.length) % tabs.length];
    next?.focus();
    selectTab(next?.dataset.tab ?? 'react');
  });
}
selectTab('react');

// --- Packages and copy buttons --------------------------------------------------------------

const packageList = byId('package-list', HTMLUListElement);
for (const info of packages) {
  const item = el('li', 'package');
  const link = el('a', 'package-name', `@waitkit/${info.name}`);
  link.href = `https://www.npmjs.com/package/@waitkit/${info.name}`;
  item.append(link, el('span', 'package-summary', info.summary));
  packageList.append(item);
}

async function copyFrom(button: HTMLButtonElement): Promise<void> {
  const source = document.getElementById(button.dataset.copy ?? '');
  if (source === null) return;
  try {
    await navigator.clipboard.writeText(source.textContent ?? '');
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Copy failed';
  }
  setTimeout(() => {
    button.textContent = 'Copy';
  }, 1500);
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  button.addEventListener('click', () => void copyFrom(button));
}
