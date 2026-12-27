// Back closes one layer of the venue (ADR-19). Every open layer has its own entry in the browser
// history, and the entry's state lists the layers open there. The router writes the entries.
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'

import { useFlowStore, type Layer } from '@/stores/flow'

/** For the venue only: call it in the setup of its view. */
export function useLayerHistory() {
  const flow = useFlowStore()
  const router = useRouter()
  const venue = router.currentRoute.value.path
  let writing = false

  /** The layers of the current entry. Empty for one that a link to the venue made. */
  const entry = () => (router.options.history.state.layers ?? []) as Layer[]

  /** Resolves when the entry is there; true if another navigation came between. */
  const go = (delta: number) =>
    new Promise<boolean>((resolve) => {
      const stop = router.afterEach((_to, _from, failure) => {
        stop()
        resolve(!!failure)
      })
      router.go(delta)
    })

  function open(layers: Layer[]) {
    const { path, query, hash } = router.currentRoute.value
    // "force": the address stays the same, which the router would otherwise ignore.
    return router.push({ path, query, hash, state: { layers }, force: true })
  }

  /**
   * Brings the history in line with the store, one step at a time, because the steps are
   * asynchronous and the layers can change meanwhile. A layer that is replaced goes back first and
   * then opens the new one, so no entry of the old one is left behind Forward.
   */
  async function write() {
    if (writing) return
    writing = true
    try {
      while (router.currentRoute.value.path === venue) {
        const have = entry()
        const want = flow.layers
        let same = 0
        while (same < have.length && have[same] === want[same]) same++
        if (have.length > same) {
          if (await go(same - have.length)) break
        } else if (want.length > same) {
          if (await open(want.slice(0, same + 1))) break
        } else break
      }
    } finally {
      writing = false
    }
  }

  /** Back, Forward or a reload: the store follows the entry, unless the size is still unanswered. */
  function read() {
    if (flow.asked) flow.showLayers(entry())
    void write() // What the entry could not open
  }

  // On arrival an entry with layers wins. Without them, those still open in the store are added.
  if (flow.asked && entry().length) flow.showLayers(entry())
  onMounted(write)
  watch(() => flow.layers, write)

  const stop = router.afterEach((to, _from, failure) => {
    if (!writing && !failure && to.path === venue) read()
  })
  onBeforeUnmount(stop)
}
