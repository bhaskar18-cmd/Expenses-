/**
 * Safely subscribes to Capacitor App `appStateChange` events when running inside
 * a native Android/iOS Capacitor shell, without failing Vite static builds in web preview.
 */

export async function subscribeAppLifecycle({ onBackground, onForeground } = {}) {
  if (typeof window === 'undefined') {
    return () => {};
  }

  let listenerHandle = null;

  try {
    const cap = window.Capacitor;
    const isNative = Boolean(
      cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform(),
    );

    if (!isNative) {
      return () => {};
    }

    let appPlugin = cap.Plugins && cap.Plugins.App;
    if (!appPlugin) {
      const pkg = '@capacitor/app';
      const mod = await import(/* @vite-ignore */ pkg);
      appPlugin = mod && mod.App;
    }

    if (appPlugin && typeof appPlugin.addListener === 'function') {
      listenerHandle = await appPlugin.addListener('appStateChange', (state) => {
        if (!state) return;
        if (state.isActive === false && typeof onBackground === 'function') {
          onBackground();
        } else if (state.isActive === true && typeof onForeground === 'function') {
          onForeground();
        }
      });
    }
  } catch {
    // Ignore when @capacitor/app plugin is absent
  }

  return () => {
    if (listenerHandle && typeof listenerHandle.remove === 'function') {
      try {
        void listenerHandle.remove();
      } catch {
        // Ignore cleanup errors
      }
    }
  };
}

export async function subscribeAppBackground(onBackground) {
  return subscribeAppLifecycle({ onBackground });
}
