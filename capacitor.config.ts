import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'app.volna.music',
  appName: 'Volna',
  webDir: 'dist',
  backgroundColor: '#0b0b0e',
  android: {
    backgroundColor: '#0b0b0e',
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0b0b0e',
      overlaysWebView: false,
    },
  },
}

export default config
