import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

const OBSIDIAN_BG = '#07090D';

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export async function initNativeMobile(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: OBSIDIAN_BG });
    await StatusBar.setOverlaysWebView({ overlay: false });
  } catch {
    // Edge-to-edge devices on Android 15+ may ignore backgroundColor/overlay changes.
  }

  try {
    await SplashScreen.hide({ fadeOutDuration: 220 });
  } catch {
    // Ignore if splash screen is already dismissed.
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
