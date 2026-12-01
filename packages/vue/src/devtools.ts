import {
  mountWaitKitDevTools,
  type WaitKitDevToolsHandle,
  type WaitKitDevToolsOptions,
} from '@waitkit/devtools';
import {
  defineComponent,
  onMounted,
  onUnmounted,
  watch,
  type ComponentObjectPropsOptions,
  type DefineSetupFnComponent,
} from 'vue';

import { useWaitKitController } from './provider';

export type { WaitKitDevToolsPosition } from '@waitkit/devtools';
export type WaitKitDevToolsProps = WaitKitDevToolsOptions;

// The annotation types every prop from WaitKitDevToolsProps. String unions use `type: null`
// (any runtime type) because Vue's String constructor cannot describe a literal union;
// @waitkit/devtools applies the defaults and ignores unknown values.
const devToolsProps: ComponentObjectPropsOptions<WaitKitDevToolsProps> = {
  position: { type: null },
  // Absent Boolean props must stay undefined so the panel applies its own default.
  defaultOpen: { type: Boolean, default: undefined },
  maxLogEntries: Number,
  theme: { type: null },
  // `false` disables the shortcut; no Boolean casting, so a bare attribute cannot mean `true`.
  shortcut: { type: null },
};

/** Builds panel options from resolved props, leaving out props that were not passed. */
function definedOptions(props: WaitKitDevToolsProps): WaitKitDevToolsOptions {
  const { position, defaultOpen, maxLogEntries, theme, shortcut } = props;
  return {
    ...(position === undefined ? {} : { position }),
    ...(defaultOpen === undefined ? {} : { defaultOpen }),
    ...(maxLogEntries === undefined ? {} : { maxLogEntries }),
    ...(theme === undefined ? {} : { theme }),
    ...(shortcut === undefined ? {} : { shortcut }),
  };
}

/** Mounts the shared floating panel for the injected controller and renders nothing itself. */
export const WaitKitDevTools: DefineSetupFnComponent<WaitKitDevToolsProps> = defineComponent(
  (props: WaitKitDevToolsProps) => {
    const controller = useWaitKitController();
    let handle: WaitKitDevToolsHandle | undefined;

    // onMounted never runs during server rendering, so SSR mounts nothing.
    onMounted(() => {
      handle = mountWaitKitDevTools(controller, definedOptions(props));
    });
    watch(
      () => definedOptions(props),
      (next) => handle?.update(next),
    );
    onUnmounted(() => {
      handle?.destroy();
      handle = undefined;
    });

    return () => null;
  },
  { name: 'WaitKitDevTools', props: devToolsProps },
);
