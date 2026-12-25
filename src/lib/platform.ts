import { Capacitor } from '@capacitor/core'

/** True inside the iPhone and Android apps, where the page is served from the app bundle, not the web. */
export const isNative = Capacitor.isNativePlatform()

/** The published site: e-mail links point here, and the app reads the daily lists from it. */
export const SITE_URL = 'https://efeberkkaradol.github.io/what-to-do/'

/**
 * Fetches one of the daily data files. The website reads its own copy; the app reads the
 * live one (refreshed every morning) and falls back to the copy it was built with.
 */
export async function fetchData(file: string): Promise<Response> {
  const stamp = `?d=${new Date().toISOString().slice(0, 13)}`
  if (isNative) {
    try {
      const res = await fetch(SITE_URL + file + stamp)
      if (res.ok) return res
    } catch {
      /* offline: the bundled copy below */
    }
  }
  return fetch(`./${file}${stamp}`)
}
