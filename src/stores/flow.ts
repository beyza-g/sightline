// The ticket flow: the state model of spec §3, without "step", which is the route.
// Engine objects are kept raw (ADR-2).
import { markRaw, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'

import { useEngine } from '@/composables/useEngine'
import { toast } from '@/copy'
import type { Chip, Direction, Group } from '@/engine'
import { useUiStore } from './ui'

export interface Message {
  text: string
  /** Offered as "Oraya yerleştir". */
  group?: Group
}

export const MIN_SIZE = 1
export const MAX_SIZE = 8
export const DEFAULT_SIZE = 2

export const useFlowStore = defineStore('flow', () => {
  const size = ref(DEFAULT_SIZE) // "N" in the spec
  const asked = ref(false)
  const sectionId = ref<string | null>(null)
  const selection = shallowRef<Group | null>(null)
  const lines = ref(false)
  const details = ref(false)
  const suggestions = ref(false)
  const compare = shallowRef<Group[] | null>(null)
  const message = shallowRef<Message | null>(null)
  /** The chips that differ from the last seat. */
  const changed = ref<Chip['key'][]>([])

  function changedChips(from: Group | null, to: Group) {
    if (!from) return []
    const { describeView } = useEngine()
    const before = describeView(from).chips
    return describeView(to)
      .chips.filter((chip) => before.find((c) => c.key === chip.key)?.text !== chip.text)
      .map((chip) => chip.key)
  }

  function select(group: Group) {
    changed.value = changedChips(selection.value, group)
    selection.value = markRaw(group)
    sectionId.value = group.section.id
  }

  /** A place chosen on the map, in the suggestions or in Compare. */
  function pick(group: Group) {
    select(group)
    suggestions.value = false
    compare.value = null
    message.value = null
  }

  /**
   * Spec §7: a selection is refitted around its middle seat. When the new size does not fit there,
   * it moves to the nearest place, in the same section if possible, and a toast says where.
   */
  function setSize(next: number) {
    asked.value = true
    const value = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(next)))
    if (value === size.value) return
    size.value = value
    compare.value = null
    message.value = null

    const old = selection.value
    if (!old) return
    const engine = useEngine()
    if (old.pit) return select(engine.standingGroup(value, old.x, old.y))

    const refit = engine.fitGroup(old.seats[(old.size - 1) >> 1]!, value)
    if (refit) return select(refit)

    const nearest = engine.nearestGroup(old, value, old.section)
    if (!nearest) {
      selection.value = null
      changed.value = []
      return
    }
    select(nearest)
    message.value = { text: toast.movedForSize(value, engine.placeLabel(nearest)) }
  }

  /** One step button or arrow key. Does nothing where the step is disabled. */
  function move(direction: Direction) {
    if (!selection.value) return
    const next = useEngine().moveGroup(selection.value, direction)
    if (!next) return
    select(next)
    message.value = null
  }

  /** null = back to the overview. A sold-out section does not open. */
  function openSection(id: string | null) {
    message.value = null
    if (id === null || id === 'P') {
      sectionId.value = id
      if (id === 'P' && !selection.value?.pit) {
        message.value = { text: toast.standing(useUiStore().isMobile) }
      }
      return
    }
    const section = useEngine().sectionsById[id]
    if (!section) return
    if (section.soldOut) message.value = { text: toast.soldOut(section.name) }
    else sectionId.value = id
  }

  /** "Baştan başla": everything except "Çizim". */
  function reset() {
    size.value = DEFAULT_SIZE
    asked.value = false
    sectionId.value = null
    selection.value = null
    details.value = false
    suggestions.value = false
    compare.value = null
    message.value = null
    changed.value = []
  }

  return {
    size,
    asked,
    sectionId,
    selection,
    lines,
    details,
    suggestions,
    compare,
    message,
    changed,
    pick,
    setSize,
    move,
    openSection,
    reset,
  }
})
