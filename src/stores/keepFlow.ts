// The choice survives a reload, and a phone that drops the tab in the background: it is kept for
// the tab (sessionStorage). A Pinia plugin, so the store and its tests know nothing about storage.
// It must not import the store or the engine, because it is part of the first download (ADR-9).
import type { PiniaPluginContext } from 'pinia'

import type { FlowSnapshot } from './flow'

const KEY = 'sightline-flow'

export function keepFlow({ store }: PiniaPluginContext) {
  if (store.$id !== 'flow') return
  // Storage can be blocked or hold something old. Then the flow starts from the beginning.
  try {
    const saved = sessionStorage.getItem(KEY)
    if (saved) store.restore(JSON.parse(saved) as FlowSnapshot)
  } catch {
    store.reset()
  }
  store.$subscribe(
    () => {
      try {
        sessionStorage.setItem(KEY, JSON.stringify(store.snapshot()))
      } catch {
        // Not kept, and nothing else changes.
      }
    },
    { flush: 'sync' },
  )
}
