import type {
  WaitKitController,
  WaitKitMatchEvent,
  WaitKitOutcome,
  WaitKitSettleResult,
} from '@waitkit/core';

export interface ActivityEntry {
  id: number;
  method: string;
  /** Path and query, shown in the row. */
  path: string;
  /** Absolute URL, shown on hover. */
  url: string;
  outcome: WaitKitOutcome;
  phase: 'delay' | 'hang' | 'done';
  /** `performance.now()` when the current phase started. */
  phaseStartedAt: number;
  result: WaitKitSettleResult | undefined;
}

interface Activity {
  readonly entries: readonly ActivityEntry[];
  setLimit: (limit: number) => void;
  clear: () => void;
  destroy: () => void;
}

function fromMatch(event: WaitKitMatchEvent): ActivityEntry {
  const { id, method, outcome } = event;
  const url = new URL(event.url);
  return {
    id,
    method,
    path: `${url.pathname}${url.search}`,
    url: event.url,
    outcome,
    phase: outcome.delayMs > 0 ? 'delay' : outcome.kind === 'timeout' ? 'hang' : 'done',
    phaseStartedAt: performance.now(),
    result: undefined,
  };
}

/** Tracks simulated requests from match to settle, newest first. */
export function trackActivity(
  controller: WaitKitController,
  limit: number,
  onChange: () => void,
): Activity {
  let maxEntries = limit;
  let entries: readonly ActivityEntry[] = [];

  function update(id: number, change: (entry: ActivityEntry) => ActivityEntry): void {
    if (!entries.some((entry) => entry.id === id)) return;
    entries = entries.map((entry) => (entry.id === id ? change(entry) : entry));
    onChange();
  }

  const unsubscribes = [
    controller.on('match', (event) => {
      entries = [fromMatch(event), ...entries].slice(0, maxEntries);
      onChange();
    }),
    controller.on('delayEnd', (event) => {
      if (event.outcome.kind !== 'timeout') return;
      update(event.id, (entry) => ({ ...entry, phase: 'hang', phaseStartedAt: performance.now() }));
    }),
    controller.on('settle', (event) => {
      update(event.id, (entry) => ({ ...entry, phase: 'done', result: event.result }));
    }),
  ];

  return {
    get entries() {
      return entries;
    },
    setLimit(next) {
      if (next === maxEntries) return;
      maxEntries = next;
      entries = entries.slice(0, maxEntries);
    },
    clear() {
      entries = [];
      onChange();
    },
    destroy() {
      for (const unsubscribe of unsubscribes) unsubscribe();
      entries = [];
    },
  };
}
