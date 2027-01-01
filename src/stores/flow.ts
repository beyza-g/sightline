// The ticket flow: the state model of spec §3, without "step", which is the route.
// Engine objects are kept raw (ADR-2).
import { computed, markRaw, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'

import { useEngine } from '@/composables/useEngine'
import { toast } from '@/copy'
import type { Chip, Direction, Group, Seat, SeatGroup, Section } from '@/engine'
import { useUiStore } from './ui'

export interface Message {
  text: string
  /** Offered as "Oraya yerleştir". */
  group?: Group
  /** Offered as "{bölüm}'a git". */
  section?: Section
}

/** What is kept for a reload (keepFlow.ts). Places are ids and points: engine objects are cyclic. */
export interface FlowSnapshot {
  size: number
  asked: boolean
  sectionId: string | null
  lines: boolean
  sheet: SheetSize
  /** The first seat of the group, or the point in the standing area. */
  place: { seat: string } | { x: number; y: number } | null
}

/** One closable layer over the venue. The section and its seat are one layer. */
export type Layer = `section:${string}` | 'suggestions' | 'compare'

const SECTION = 'section:'

/** The heights of the seat sheet on a phone, from the lowest up (useSheetSnap.ts). */
export const SHEET_SIZES = ['small', 'half', 'full'] as const
export type SheetSize = (typeof SHEET_SIZES)[number]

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
  /** The last height of the seat sheet, which the next selection keeps. */
  const sheet = ref<SheetSize>('half')
  const suggestions = ref(false)
  const compare = shallowRef<Group[] | null>(null)
  const message = shallowRef<Message | null>(null)
  /** The chips that differ from the last seat. */
  const changed = ref<Chip['key'][]>([])

  /** The first selection of a page load has not opened its view yet. Not reactive. */
  let flightWaits = true

  /** True once: the first seat chosen on this page load is reached by a flight (ADR-22). */
  function takeFlight() {
    const waits = flightWaits
    flightWaits = false
    return waits
  }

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
  }

  /** Selects a place and opens its section. */
  function enter(group: Group) {
    select(group)
    sectionId.value = group.section.id
  }

  /** A place chosen on the map, in the suggestions or in Compare. */
  function pick(group: Group) {
    enter(group)
    suggestions.value = false
    compare.value = null
    message.value = null
  }

  /** A click or Enter on a seat: places the group there, or says why it cannot. */
  function chooseSeat(seat: Seat) {
    const engine = useEngine()
    const group = engine.fitGroup(seat, size.value)
    if (group) pick(group)
    else fail(seat, engine.nearestGroup(seat, size.value, seat.sectionRef), seat.state === 'sold')
  }

  /** No room at this seat, or it is sold. The current selection stays. */
  function fail(seat: Seat, nearest: SeatGroup | null, isSold: boolean) {
    if (seat.sectionRef.soldOut) return reportSoldOut(seat.sectionRef)
    if (!nearest) return
    const text = isSold ? toast.soldSeat : toast.noFit
    message.value = { text: text(size.value, useEngine().placeLabel(nearest)), group: nearest }
  }

  function reportSoldOut(section: Section) {
    const other = useEngine().alternativeTo(section, size.value) ?? undefined
    message.value = { text: toast.soldOut(section.name, other?.name), section: other }
  }

  /**
   * Spec §7: a selection is refitted around its middle seat. When the new size does not fit there,
   * it moves to the nearest place, in the same section if possible. A toast says where it is now, but
   * not over the suggestions: their cards change with the size, and they say so themselves.
   * The overview and another open section stay as they are (ADR-19).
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
    const place = sectionId.value === old.section.id ? enter : select
    const refit = old.pit
      ? engine.standingGroup(value, old.x, old.y)
      : engine.fitGroup(old.seats[(old.size - 1) >> 1]!, value)
    if (refit) {
      place(refit)
      if (!suggestions.value) {
        message.value = { text: toast.refitted(value, engine.placeLabel(refit)) }
      }
      return
    }
    if (old.pit) return // for the type: a standing group always fits

    const nearest = engine.nearestGroup(old, value, old.section)
    if (!nearest) {
      selection.value = null
      changed.value = []
      return
    }
    place(nearest)
    if (!suggestions.value) {
      message.value = { text: toast.movedForSize(value, engine.placeLabel(nearest)) }
    }
  }

  /** The ✕ of the seat panel, and of the seat on the overview. Zooming out never does this. */
  function closeSelection() {
    selection.value = null
    changed.value = []
    message.value = null
  }

  /** The current place next to the suggestions (spec §5 "Compare"). */
  function openCompare() {
    message.value = null
    compare.value = useEngine()
      .compareList(selection.value, size.value)
      .map((group) => markRaw(group))
  }

  /** One step button or arrow key. Does nothing where the step is disabled. */
  function move(direction: Direction) {
    if (!selection.value) return
    const next = useEngine().moveGroup(selection.value, direction)
    if (!next) return
    select(next)
    message.value = null
  }

  /** null = back to the overview, where the selection stays (ADR-19). A sold-out section opens too, with a toast that suggests another. */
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
    sectionId.value = id
    if (section.soldOut) reportSoldOut(section)
  }

  /**
   * A section chosen by name: the group goes to its middle, where Sıra and Koltuk can move it on. A
   * seat that is already in the section stays. The suggestions close, if they are open. In the standing area only a tap can say where.
   */
  function chooseSection(id: string) {
    const engine = useEngine()
    const section = engine.sectionsById[id]
    suggestions.value = false
    if (!section || section.soldOut || selection.value?.section.id === id) {
      if (id !== sectionId.value) openSection(id)
      return
    }
    const group = engine.placeInSection(section, size.value)
    if (group) return pick(group)
    // The section opens without a place, and the toast offers the nearest one elsewhere.
    openSection(id)
    const { x0, x1, y0, y1 } = section.bounds
    const nearest = engine.nearestGroup({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, size.value)
    if (nearest) {
      const text = toast.noFit(size.value, engine.placeLabel(nearest))
      message.value = { text, group: nearest }
    }
  }

  /** What is open, from the bottom up. Esc and Back close the last one. */
  const layers = computed<Layer[]>(() => [
    ...(sectionId.value ? [`${SECTION}${sectionId.value}` as const] : []),
    ...(suggestions.value ? ['suggestions' as const] : []),
    ...(compare.value ? ['compare' as const] : []),
  ])

  /** Opens and closes layers until these are open. An unknown section stays closed. */
  function showLayers(next: readonly Layer[]) {
    const section = next.find((layer) => layer.startsWith(SECTION))
    const id = section?.slice(SECTION.length) ?? null
    if (id !== sectionId.value) openSection(id)
    suggestions.value = next.includes('suggestions')
    if (!next.includes('compare')) compare.value = null
    else if (!compare.value) openCompare()
  }

  /** Esc: one layer at a time (spec §4). */
  function closeLayer() {
    showLayers(layers.value.slice(0, -1))
  }

  /** "Baştan başla": everything except "Çizim". */
  function reset() {
    size.value = DEFAULT_SIZE
    asked.value = false
    sectionId.value = null
    selection.value = null
    details.value = false
    sheet.value = 'half'
    suggestions.value = false
    compare.value = null
    message.value = null
    changed.value = []
  }

  function snapshot(): FlowSnapshot {
    const group = selection.value
    return {
      size: size.value,
      asked: asked.value,
      sectionId: sectionId.value,
      lines: lines.value,
      sheet: sheet.value,
      place: group && (group.pit ? { x: group.x, y: group.y } : { seat: group.seats[0]!.id }),
    }
  }

  /** Takes over only what still exists: an unknown section or a taken seat is left out. */
  function restore(saved: FlowSnapshot) {
    const { allSeats, groupAt, sectionsById, standingGroup } = useEngine()
    if (!saved.asked || !(saved.size >= MIN_SIZE && saved.size <= MAX_SIZE)) return
    size.value = Math.round(saved.size)
    asked.value = true
    lines.value = !!saved.lines
    if (SHEET_SIZES.includes(saved.sheet)) sheet.value = saved.sheet
    const id = saved.sectionId
    sectionId.value = id === 'P' || (id && sectionsById[id]) ? id : null

    const { place } = saved
    if (!place) return
    if ('seat' in place) {
      const first = allSeats.find((seat) => seat.id === place.seat)
      const group =
        first && groupAt(first.sectionRef, first.rowIndex, first.index, size.value, true)
      selection.value = group ? markRaw(group) : null
    } else if (Number.isFinite(place.x) && Number.isFinite(place.y)) {
      selection.value = markRaw(standingGroup(size.value, place.x, place.y))
    }
    if (selection.value) flightWaits = false
  }

  return {
    size,
    asked,
    sectionId,
    selection,
    lines,
    details,
    sheet,
    suggestions,
    compare,
    message,
    changed,
    layers,
    pick,
    chooseSeat,
    fail,
    setSize,
    move,
    closeSelection,
    openCompare,
    openSection,
    chooseSection,
    showLayers,
    closeLayer,
    reset,
    takeFlight,
    snapshot,
    restore,
  }
})
