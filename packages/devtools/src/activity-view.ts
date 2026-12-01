import type { ActivityEntry } from './activity';
import { button, element, text } from './dom';

function formatMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  return `${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)}s`;
}

interface Badge {
  tone: 'delay' | 'error' | 'timeout' | 'muted';
  text: string;
}

function finishedBadge({ outcome, result }: ActivityEntry): Badge {
  if (result === 'aborted') return { tone: 'muted', text: 'aborted' };
  if (outcome.kind === 'error') return { tone: 'error', text: String(outcome.response.status) };
  if (outcome.kind === 'timeout')
    return { tone: 'timeout', text: `timeout ${formatMs(outcome.timeoutMs)}` };
  if (outcome.delayMs > 0) return { tone: 'delay', text: `+${formatMs(outcome.delayMs)}` };
  return { tone: 'muted', text: 'pass' };
}

interface Row {
  node: HTMLLIElement;
  update: (entry: ActivityEntry) => void;
  tick: (now: number) => void;
}

function createRow(initial: ActivityEntry): Row {
  const method = element('span', 'method mono');
  const path = element('span', 'path mono');
  const badge = element('span', 'badge mono');
  const fill = element('span', 'bar-fill');
  const bar = element('span', 'bar', fill);
  const node = element('li', 'row', method, path, badge);
  text(method, initial.method);
  text(path, initial.path);
  node.title = initial.url;
  bar.setAttribute('aria-hidden', 'true');

  let current: ActivityEntry | undefined;
  function tick(now: number): void {
    if (!current || current.phase === 'done') return;
    const { phase, outcome, phaseStartedAt } = current;
    const total =
      phase === 'delay' ? outcome.delayMs : outcome.kind === 'timeout' ? outcome.timeoutMs : 0;
    const elapsed = Math.min(total, Math.max(0, now - phaseStartedAt));
    text(badge, `${phase === 'hang' ? 'hanging' : 'waiting'} ${formatMs(total - elapsed)}`);
    fill.style.transform = `scaleX(${total > 0 ? elapsed / total : 1})`;
  }

  function update(entry: ActivityEntry): void {
    if (current === entry) return;
    current = entry;
    node.dataset.phase = entry.phase;
    if (entry.result === undefined) delete node.dataset.result;
    else node.dataset.result = entry.result;
    if (entry.phase === 'done') {
      const finished = finishedBadge(entry);
      badge.dataset.tone = finished.tone;
      text(badge, finished.text);
      bar.remove();
    } else {
      const tone = entry.phase === 'hang' ? 'timeout' : 'delay';
      badge.dataset.tone = tone;
      bar.dataset.tone = tone;
      if (bar.parentNode === null) node.append(bar);
      tick(entry.phaseStartedAt);
    }
  }

  return { node, update, tick };
}

interface ActivityView {
  node: HTMLElement;
  render: (entries: readonly ActivityEntry[], waiting: number) => void;
  tick: (now: number) => void;
  destroy: () => void;
}

export function createActivityView(
  id: string,
  clear: () => void,
  signal: AbortSignal,
): ActivityView {
  const label = element('span', 'label', 'Activity');
  label.id = id;
  const clearButton = button('text-button', 'Clear');
  clearButton.addEventListener('click', clear, { signal });
  const heading = element('div', 'section-head', label);
  const empty = element(
    'p',
    'empty',
    'No simulated requests yet. Pick a scenario, then trigger a request in your app.',
  );
  const list = element('ul', 'activity');
  list.setAttribute('aria-label', 'Simulated requests');
  const announcements = element('span', 'sr-only');
  announcements.setAttribute('aria-live', 'polite');
  const node = element('section', 'section', heading, empty, announcements);
  node.setAttribute('aria-labelledby', id);
  const rows = new Map<number, Row>();

  return {
    node,
    render(entries, waiting) {
      const finished = entries.length - waiting;
      text(label, waiting > 0 ? `Activity · ${waiting} waiting` : 'Activity');
      text(announcements, finished > 0 ? `${finished} simulated requests finished` : '');
      if (entries.length === 0) {
        clearButton.remove();
        if (list.parentNode !== null) list.replaceWith(empty);
      } else if (list.parentNode === null) {
        heading.append(clearButton);
        empty.replaceWith(list);
      }

      const ids = new Set(entries.map((entry) => entry.id));
      for (const [entryId, row] of rows) {
        if (!ids.has(entryId)) {
          row.node.remove();
          rows.delete(entryId);
        }
      }
      let next = list.firstChild;
      for (const entry of entries) {
        const row = rows.get(entry.id) ?? createRow(entry);
        rows.set(entry.id, row);
        row.update(entry);
        if (row.node !== next) list.insertBefore(row.node, next);
        next = row.node.nextSibling;
      }
    },
    tick(now) {
      for (const row of rows.values()) row.tick(now);
    },
    destroy() {
      rows.clear();
    },
  };
}
