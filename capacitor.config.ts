import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tradex.journal',
  appName: 'TradeX',
  webDir: 'dist',
  backgroundColor: '#07090D',
  server: {
    androidScheme: 'https',
    cleartext: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: '#07090D',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      backgroundColor: '#07090D',
      style: 'DARK',
    },
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#07090D',
  },
};

export default config;
