import {
  mountWaitKitDevTools,
  type WaitKitDevToolsHandle,
  type WaitKitDevToolsOptions,
} from '@waitkit/devtools';
import { type ReactNode, useEffect, useRef } from 'react';

import { useWaitKitController } from './provider';

export type { WaitKitDevToolsPosition } from '@waitkit/devtools';

export type WaitKitDevToolsProps = WaitKitDevToolsOptions;

function definedOptions(
  props: Partial<Record<keyof WaitKitDevToolsOptions, unknown>>,
): WaitKitDevToolsOptions {
  const options: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) if (value !== undefined) options[key] = value;
  return options;
}

/** Floating development panel from `@waitkit/devtools`. Renders nothing into the React tree. */
export function WaitKitDevTools(props: WaitKitDevToolsProps): ReactNode {
  const controller = useWaitKitController();
  const { position, defaultOpen, maxLogEntries, theme, shortcut } = props;
  const latest = useRef<WaitKitDevToolsOptions>({});
  const handle = useRef<WaitKitDevToolsHandle | undefined>(undefined);

  // Declared before the mount effect so the first mount reads the current props.
  useEffect(() => {
    latest.current = definedOptions({ position, defaultOpen, maxLogEntries, theme, shortcut });
    handle.current?.update(latest.current);
  }, [position, defaultOpen, maxLogEntries, theme, shortcut]);

  useEffect(() => {
    const mounted = mountWaitKitDevTools(controller, latest.current);
    handle.current = mounted;
    return () => {
      handle.current = undefined;
      mounted.destroy();
    };
  }, [controller]);

  return null;
}
