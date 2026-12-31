// The places of Compare as its cards show them, on every layout (ADR-19).
import { computed } from 'vue'

import { compare as copy, panel, placeTitle, suggestions } from '@/copy'
import { priceDifference, ratingStep, type Group } from '@/engine'
import { useFlowStore } from '@/stores/flow'
import { useEngine } from './useEngine'
import { priceNoteOf } from './useSeatPanel'

/** The first place is the one that the others are compared with. */
export function useComparePlaces(groups: () => Group[]) {
  const flow = useFlowStore()
  const { describeView, formatPrice, placeLabel, recommend } = useEngine()

  return computed(() => {
    const all = groups()
    const reference = all[0]!
    const titles = new Map(recommend(flow.size).map(({ title, group }) => [group.key, title]))
    return all.map((group) => {
      const view = describeView(group)
      const isCurrent = group.key === flow.selection?.key
      const { id, name } = group.section
      const label = placeLabel(group)
      const difference = priceDifference(reference, group)
      return {
        group,
        rating: view.rating,
        isCurrent,
        /** "C Blok", or "Ayakta". */
        name: group.pit ? copy.standing : name,
        /** With the row and the seats. */
        title: group.pit ? copy.standing : label,
        seats: copy.seats(group),
        /** For screen readers, after the words of the button. */
        fullName: placeTitle(group, label),
        price: formatPrice(group.total),
        priceNote: priceNoteOf(group),
        tag: isCurrent ? copy.current : titles.get(group.key),
        warning: warningOf(view),
        action: isCurrent
          ? copy.keep
          : group.pit
            ? suggestions.choose
            : flow.selection
              ? copy.moveTo(id)
              : copy.pick(id),
        alt: panel.preview(label, [`${view.rating} görüş`, ...view.chips.map((chip) => chip.text)]),
        /** What is different from the reference, which has none. Always two short lines. */
        lines:
          group === reference
            ? null
            : {
                view: copy.view[ratingStep(describeView(reference).rating, view.rating)],
                price: copy.price(difference, formatPrice(Math.abs(difference))),
              },
      }
    })
  })
}

export type ComparePlace = ReturnType<typeof useComparePlaces>['value'][number]

/** What a restricted view hides; other places have no warning. */
export const warningOf = ({
  rating,
  chips,
}: ReturnType<ReturnType<typeof useEngine>['describeView']>) =>
  rating === 'Kısıtlı' ? chips.find((chip) => chip.key === 'sight')?.text : undefined
