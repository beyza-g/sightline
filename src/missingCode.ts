// When a file of the app does not load. After a new version, a page that is still open asks for
// files that are gone, and Safari keeps a failed import until the page is loaded again. So the page
// is loaded again, once for each thing that fails; the choice is kept for the tab (keepFlow.ts).
// When that did not help, App.vue shows a message with a button.
import { shallowRef } from 'vue'

const KEY = 'sightline-reloaded'

/** The path that "Tekrar dene" opens. null: nothing is missing. */
export const missing = shallowRef<string | null>(null)

const here = () => location.pathname + location.search + location.hash

export const page = {
  /** As a new page. A reload keeps the scroll position and the layers of the history entry. */
  open(path: string) {
    if (path === here()) location.reload()
    else location.assign(path)
  },
}

const read = () => JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as string[]

/** False when the page was already loaded again for it, or when that could not be remembered. */
function isFirstTime(name: string) {
  try {
    const names = read()
    if (names.includes(name)) return false
    sessionStorage.setItem(KEY, JSON.stringify([...names, name]))
    return true
  } catch {
    return false
  }
}

/** The visitor is leaving. The browser stops the files on their way, so they fail but are not missing. */
let isLeaving = false

/** `name` is what did not load: the path of a screen, or a part of one. */
export function onMissing(name: string, path = here()) {
  // A new page load would bring the visitor back.
  if (isLeaving) return
  // Offline a new page would be the browser's error page.
  if (navigator.onLine && isFirstTime(name)) page.open(path)
  else missing.value = path
}

/** It loaded, so the next failure is a new one. */
export function onLoaded(name: string) {
  try {
    const names = read()
    if (names.includes(name)) {
      sessionStorage.setItem(KEY, JSON.stringify(names.filter((other) => other !== name)))
    }
  } catch {
    // Without storage nothing was remembered.
  }
}

export function retry() {
  if (missing.value !== null && navigator.onLine) page.open(missing.value)
}

/** ms before the second try. */
const AGAIN = 300
/** The same for a part of a screen, which nobody waits for: a page that is being left is gone by then. */
const PART_AGAIN = 2000

/** A file that fails gets a second try. */
export async function loadCode<T>(load: () => Promise<T>, again = AGAIN) {
  isLeaving = false
  // One for each load, because two can run at once.
  const leave = () => (isLeaving = true)
  // Only meanwhile: some browsers do not keep a page with this listener for Back.
  window.addEventListener('beforeunload', leave)
  try {
    return await load()
  } catch (error) {
    await new Promise((resolve) => setTimeout(resolve, again))
    // Vite asks for a stylesheet only once, so the second try would open the screen without it.
    if (isLeaving || String(error).includes('preload CSS')) throw error
    return await load()
  } finally {
    window.removeEventListener('beforeunload', leave)
  }
}

/** For a part of a screen that loads later. The screens themselves: router/index.ts. */
export async function loadPart<T>(name: string, load: () => Promise<T>) {
  const path = here()
  try {
    const part = await loadCode(load, PART_AGAIN)
    onLoaded(name)
    return part
  } catch (error) {
    // Not when the visitor has gone on to another screen.
    if (path === here()) onMissing(name)
    throw error
  }
}
