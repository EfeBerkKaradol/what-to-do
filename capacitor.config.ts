import type { CapacitorConfig } from '@capacitor/cli'

// The iPhone and Android apps are the same site, bundled inside each app (dist/), not loaded from the web.
const config: CapacitorConfig = {
  // Change this to the identifier registered on the Apple Developer account if it differs.
  appId: 'com.efeberkkaradol.etkinlikfikrim',
  appName: 'Etkinlik Fikrim',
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
  android: {
    backgroundColor: '#000000',
    // Android 15 and later draw under the status and gesture bars; keep the page between them.
    adjustMarginsForEdgeToEdge: 'force',
  },
  plugins: {
    StatusBar: { style: 'DARK', overlaysWebView: true },
  },
}

export default config
