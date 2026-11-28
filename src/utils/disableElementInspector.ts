import { DeviceEventEmitter, TurboModule, TurboModuleRegistry } from 'react-native';

interface DevSettingsModule extends TurboModule {
  toggleElementInspector(): void;
}

/**
 * React Native persists "Show Element Inspector" in dev builds. On launch, native
 * code re-enables the overlay when that flag is set. Turn it off after bootstrap.
 */
export function disableElementInspectorOnLaunch(): (() => void) | undefined {
  if (!__DEV__) {
    return;
  }

  let inspectorVisible = false;
  const subscription = DeviceEventEmitter.addListener('toggleElementInspector', () => {
    inspectorVisible = !inspectorVisible;
  });

  const timeout = setTimeout(() => {
    if (inspectorVisible) {
      TurboModuleRegistry.get<DevSettingsModule>('DevSettings')?.toggleElementInspector();
    }
    subscription.remove();
  }, 100);

  return () => {
    clearTimeout(timeout);
    subscription.remove();
  };
}
