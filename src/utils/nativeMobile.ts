import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

const BG = '#0a0e14';

export async function initNativeMobile(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: BG });
    await StatusBar.setOverlaysWebView({ overlay: false });
  } catch {
    // Android 15+ edge-to-edge devices handle system bar appearance via window insets.
  }

  try {
    await SplashScreen.hide({ fadeOutDuration: 200 });
  } catch {
    // Already dismissed.
  }
}

export function registerNativeBackHandler(onBack: () => boolean): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};

  const handlePromise = CapApp.addListener('backButton', ({ canGoBack }) => {
    const handled = onBack();
    if (!handled) {
      if (canGoBack) {
        window.history.back();
      } else {
        CapApp.exitApp();
      }
    }
  });

  return () => {
    handlePromise.then((h) => h.remove()).catch(() => {});
  };
}
