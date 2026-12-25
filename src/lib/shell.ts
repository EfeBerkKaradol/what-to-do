import { App } from '@capacitor/app'
import { isNative } from './platform'

/** What the page needs from whatever it runs in: Android's back button, or an offline copy on the web. */
export function startShell() {
  if (isNative) {
    // Back goes to the previous page; on the first one it leaves the app. iPhones never send this.
    void App.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack && window.location.hash.length > 2) window.history.back()
      else void App.exitApp()
    })
    return
  }
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => undefined))
  }
}
