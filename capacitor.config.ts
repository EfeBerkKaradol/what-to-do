import type { CapacitorConfig } from '@capacitor/cli'

// The iPhone app is the same site, bundled inside the app (dist/), not loaded from the web.
const config: CapacitorConfig = {
  // Change this to the identifier registered on the Apple Developer account if it differs.
  appId: 'com.efeberkkaradol.neyapsak',
  appName: 'Ne Yapsak',
  webDir: 'dist',
  backgroundColor: '#000000',
  ios: {
    // The page handles the notch and home bar itself with env(safe-area-inset-*).
    contentInset: 'never',
    backgroundColor: '#000000',
    // Lets the swipe-back gesture and link previews feel native.
    allowsLinkPreview: false,
    limitsNavigationsToAppBoundDomains: false,
  },
  plugins: {
    StatusBar: { style: 'DARK', overlaysWebView: true },
  },
}

export default config
