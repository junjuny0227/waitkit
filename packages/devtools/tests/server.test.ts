// @vitest-environment node

import type { WaitKitController } from '@waitkit/core';
import { expect, it } from 'vitest';

import { mountWaitKitDevTools } from '../src';

it('mounts a server no-op without touching the controller or browser globals', () => {
  const controller = new Proxy<WaitKitController>({} as WaitKitController, {
    get() {
      throw new Error('server mount accessed the controller');
    },
  });
  expect(typeof document).toBe('undefined');
  const handle = mountWaitKitDevTools(controller, { theme: 'system' });
  expect(() => {
    handle.update({ defaultOpen: false });
    handle.destroy();
    handle.destroy();
  }).not.toThrow();
});
