// What the two difference lines of Compare say (ADR-19). Which places it shows is compareList.
import type { Group, Rating } from './types'

/** How many of the three bars a rating fills. */
export const RATING_LEVEL: Record<Rating, 1 | 2 | 3> = { Mükemmel: 3, İyi: 2, Kısıtlı: 1 }

/** 1 = a better view than the reference, 0 = the same level, -1 = a weaker one. */
export const ratingStep = (reference: Rating, other: Rating) =>
  Math.sign(RATING_LEVEL[other] - RATING_LEVEL[reference]) as 1 | 0 | -1

/** What `other` costs more than the reference; negative when it costs less. */
export const priceDifference = (reference: Group, other: Group) => other.total - reference.total
