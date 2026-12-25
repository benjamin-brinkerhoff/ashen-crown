import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.benjamin.ashencrown',
  appName: 'Ashen Crown',
  webDir: 'dist',
  backgroundColor: '#0a0e16',
  ios: {
    contentInset: 'never',
    allowsLinkPreview: false,
    scrollEnabled: false,
  },
};

export default config;
