// Makes the pictures behind the first seat view while a section is open and nothing moves, so that
// the first seat opens without a pause on a slow phone (ADR-22). What is not ready by then is made
// by the first frame, as before.
import { onScopeDispose, watch } from 'vue'

import { useEngine } from './useEngine'

/** ms that must be free. An idle moment during a glide or a drag is shorter. */
const FREE = 20
/** Without requestIdleCallback (Safari): after the fly-in of 850 ms, with room between the steps. */
const FIRST = 1000
const NEXT = 60

export function usePreparedView(isOpen: () => boolean) {
  const { prepareView, whenReady } = useEngine()
  const steps = [...prepareView]
  let cancel = () => {}

  function run() {
    steps.shift()?.()
    wait(NEXT)
  }
  function wait(delay: number) {
    cancel()
    if (!steps.length) return
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback((idle) => (idle.timeRemaining() > FREE ? run() : wait(delay)))
      cancel = () => cancelIdleCallback(id)
    } else {
      const id = setTimeout(run, delay)
      cancel = () => clearTimeout(id)
    }
  }

  let left = false
  watch(
    isOpen,
    (open) => {
      cancel()
      if (open) whenReady(() => !left && isOpen() && wait(FIRST))
    },
    { immediate: true },
  )
  onScopeDispose(() => {
    left = true
    cancel()
  })
}
