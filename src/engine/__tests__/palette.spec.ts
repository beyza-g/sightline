// @vitest-environment node
// Contrast on the palette (spec §9, docs/plan-v2.md §4).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import {
  AMBER,
  BRAND,
  CATEGORY_COLORS,
  MAP,
  NIGHT,
  SPEC,
  TERRACE_COLORS,
  grade,
} from '../render/palette'

type Rgb = [number, number, number]

/** "#rgb", "#rrggbb" or "rgba(r,g,b,a)", painted over an opaque colour. */
function paint(color: string, under: Rgb = [0, 0, 0]): Rgb {
  if (color.startsWith('#')) {
    const hex = color.length === 4 ? color.replace(/[^#]/g, '$&$&') : color
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
  }
  const [r, g, b, a] = color.match(/[\d.]+/g)!.map(Number)
  return [r!, g!, b!].map((value, i) => value * a! + under[i]! * (1 - a!)) as Rgb
}

function luminance(rgb: Rgb) {
  const [r, g, b] = rgb.map((value) => {
    const v = value / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function ratio(a: Rgb, b: Rgb) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high! + 0.05) / (low! + 0.05)
}

/** Text or a mark on a surface, which may let the colour below it through. */
const contrast = (ink: string, surface: string, below = '#000000') => {
  const background = paint(surface, paint(below))
  return ratio(paint(ink, background), background)
}

const categories = Object.values(CATEGORY_COLORS)
const terraces = Object.values(TERRACE_COLORS).flat()

describe('text on the canvas', () => {
  // The plates let a little of the picture through; white below them is the worst case.
  const WHITE = '#ffffff'

  it.each([MAP.labelText, MAP.pitLabel, ...categories])('section label, %s', (ink) => {
    expect(contrast(ink, MAP.label, WHITE)).toBeGreaterThanOrEqual(4.5)
  })

  const plates: [string, string, string][] = [
    ['sold-out label', MAP.labelOffText, MAP.labelOff],
    ['tooltip title', MAP.tooltipTitle, MAP.tooltip],
    ['tooltip detail', MAP.tooltipDetail, MAP.tooltip],
    ['seat number', MAP.seatNumber, AMBER],
    ['sound desk', MAP.deskText, MAP.deskTop],
    ...[...terraces, MAP.stairs].map((floor): [string, string, string] => [
      'row number',
      MAP.rowNumber,
      floor,
    ]),
  ]

  it.each(plates)('%s: %s on %s', (_, ink, surface) => {
    expect(contrast(ink, surface, WHITE)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('v2 colours', () => {
  const seats = [
    BRAND.category1,
    BRAND.category2,
    BRAND.category3,
    BRAND.standing,
    NIGHT.accessible,
  ]

  it('are the spec colours with saturation and contrast applied', () => {
    expect(grade('#808080', 1, 1)).toBe('#808080')
    expect(NIGHT.selected).toBe(grade(SPEC.selected))
    expect(NIGHT.selected).not.toBe(SPEC.selected.toLowerCase())
  })

  it.each([
    ['deep background', NIGHT.background, SPEC.background],
    ['venue shadows', NIGHT.shadow, SPEC.shadow],
  ])('keep the %s navy, not near-black', (_, drawn, spec) => {
    expect(drawn).toBe(spec)
    const [red, green, blue] = paint(drawn)
    expect(blue - Math.max(red, green)).toBeGreaterThanOrEqual(10)
  })

  it.each([NIGHT.selected, ...seats])('%s reads against the terraces', (color) => {
    expect(contrast(color, NIGHT.surface)).toBeGreaterThanOrEqual(3)
    expect(contrast(color, NIGHT.background)).toBeGreaterThanOrEqual(3)
    expect(contrast(color, BRAND.mapGround)).toBeGreaterThanOrEqual(3)
  })

  // Known problem 1: amber on Category 2 is about 1:1. The selection needs a dark outline.
  it('separates the selection from seats by a dark outline, not by amber', () => {
    expect(contrast(NIGHT.selected, BRAND.category2)).toBeLessThan(1.2)
    for (const color of [NIGHT.selected, ...seats]) {
      expect(contrast(NIGHT.background, color)).toBeGreaterThanOrEqual(3)
    }
  })

  // Known problem 2: charcoal sold seats are too close to the terrace, so their shape carries the
  // state, and its pale edge has to be seen (backlog 8). Luminance only, so it holds in greyscale.
  it('cannot show a sold seat by its charcoal alone', () => {
    expect(contrast(MAP.seatSold, NIGHT.surface)).toBeLessThan(3)
  })

  it.each([...terraces, ...MAP.soldRows])('outlines sold seats on a %s terrace', (terrace) => {
    expect(contrast(MAP.seatSoldEdge, terrace)).toBeGreaterThanOrEqual(3)
  })

  it.each(Object.keys(CATEGORY_COLORS))('category %s seats read on their terrace', (id) => {
    for (const terrace of TERRACE_COLORS[id]!) {
      expect(contrast(CATEGORY_COLORS[id]!, terrace)).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('brand.css', () => {
  const tokens = readFileSync('src/styles/brand.css', 'utf8')
  const token = (name: string) => new RegExp(`--${name}: ([^;]+);`).exec(tokens)?.[1]

  it.each(Object.keys(CATEGORY_COLORS))('has the map colours of category %s', (id) => {
    expect(token(`category-${id}`)).toBe(CATEGORY_COLORS[id])
    expect(token(`category-${id}-terrace`)).toBe(TERRACE_COLORS[id]![0])
    expect(token(`category-${id}-terrace-alt`)).toBe(TERRACE_COLORS[id]![1])
  })

  it('has the map colours of the standing area and the sold seats', () => {
    expect(token('pit-dot')).toBe(BRAND.standing)
    expect(token('sold-seat')).toBe(MAP.seatSold)
    expect(token('sold-seat-edge')).toBe(MAP.seatSoldEdge)
    expect([token('sold-terrace'), token('sold-terrace-alt')]).toEqual(MAP.soldRows)
  })
})
