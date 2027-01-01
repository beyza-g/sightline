// Text of the HTML controls over the map (docs/v2-visual-spec.md §9). The plates let a little of the
// canvas through, so the contrast depends on what is drawn behind them. axe cannot see a canvas.
import { expect, test, type Page } from '@playwright/test'

import { choose, enterSection, glide, openVenue } from './helpers'

/** The worst contrast of each text over the canvas, for the lightest and darkest pixel behind it. */
const readContrast = (page: Page) =>
  page.evaluate(() => {
    type Rgba = [number, number, number, number]
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[role=img]')!
    const ctx = canvas.getContext('2d')!
    const box = canvas.getBoundingClientRect()
    const scale = canvas.width / box.width

    const parse = (color: string): Rgba => {
      const [r = 0, g = 0, b = 0, a = 1] = (color.match(/[\d.]+/g) ?? []).map(Number)
      return [r, g, b, a]
    }
    const over = (top: Rgba, under: Rgba): Rgba => {
      const mix = (i: 0 | 1 | 2) => top[i] * top[3] + under[i] * (1 - top[3])
      return [mix(0), mix(1), mix(2), 1]
    }
    const luminance = ([r, g, b]: Rgba) => {
      const linear = (value: number) =>
        value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
    }

    const results: { text: string; ratio: number }[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent!.trim()
      const element = walker.currentNode.parentElement!
      // White on the dark disc of the active label, which is a pseudo-element.
      if (element.matches('.on .number')) continue
      if (!text || element.closest('[aria-disabled=true], :disabled, dialog, [role=grid]')) continue
      // Under the edge of the small seat sheet.
      if (element.closest('.bottom-sheet [inert]')) continue
      if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      const range = document.createRange()
      range.selectNodeContents(walker.currentNode)
      const rect = range.getBoundingClientRect()
      const isOverMap = rect.width > 2 && rect.top >= box.top && rect.bottom <= box.bottom
      if (!isOverMap || rect.left < 0 || rect.right > box.right) continue

      // The backgrounds behind the text, from the top down to the first opaque one.
      const layers: Rgba[] = []
      for (let at: Element | null = element; at && !at.contains(canvas); at = at.parentElement) {
        const layer = parse(getComputedStyle(at).backgroundColor)
        if (layer[3] > 0) layers.push(layer)
        if (layer[3] === 1) break
      }
      const { data } = ctx.getImageData(
        (rect.left - box.left) * scale,
        (rect.top - box.top) * scale,
        Math.ceil(rect.width * scale),
        Math.ceil(rect.height * scale),
      )
      let lightest: Rgba = [0, 0, 0, 1]
      let darkest: Rgba = [255, 255, 255, 1]
      for (let i = 0; i < data.length; i += 4) {
        const pixel: Rgba = [data[i]!, data[i + 1]!, data[i + 2]!, 1]
        if (luminance(pixel) > luminance(lightest)) lightest = pixel
        if (luminance(pixel) < luminance(darkest)) darkest = pixel
      }
      const ratios = [lightest, darkest].map((pixel) => {
        const surface = layers.reduceRight((under, layer) => over(layer, under), pixel)
        const ink = over(parse(getComputedStyle(element).color), surface)
        const [low, high] = [luminance(ink), luminance(surface)].sort((a, b) => a - b)
        return (high! + 0.05) / (low! + 0.05)
      })
      results.push({ text, ratio: Math.min(...ratios) })
    }
    return results
  })

async function expectReadable(page: Page, texts: string[]) {
  const results = await readContrast(page)
  // The samples must include the controls that this test is about.
  for (const text of texts) expect(results.map((result) => result.text)).toContain(text)
  expect(results.filter(({ ratio }) => ratio < 4.5)).toEqual([])
}

/** The controls that must be among the samples. */
const DESKTOP_TEXTS = {
  'the overview': ['Kategori 1', 'Bana öner'],
  'an open section': ['Tüm mekân', 'Bana öner', 'Kişi başı 2.450 ₺'],
  'the standing area': ['Tüm mekân', 'Bana öner'],
}
const PHONE_TEXTS = {
  'the overview': ['Kategori', 'Kısıtlı', 'Bana öner', 'ya da bir bölüme dokun, yaklaş'],
  'an open section': [
    'Kişi başı 2.450 ₺',
    "Kısıtlı 1.950 ₺'den",
    'Kısıtlı',
    'Tüm mekân',
    'Bana öner',
  ],
  'the standing area': ['Kişi başı 1.650 ₺', 'Tüm mekân', 'Bana öner'],
}

// The map passes under the controls when it is zoomed (ADR-19).
test('text over the zoomed overview of a phone is at least 4.5:1', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/mekan')
  await page.getByRole('button', { name: '3 kişi', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.waitForLoadState('networkidle') // eslint-disable-line playwright/no-networkidle
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'Yakınlaştır' }).click()
    await page.waitForTimeout(500) // eslint-disable-line playwright/no-wait-for-timeout
    await expectReadable(page, PHONE_TEXTS['the overview'])
  }
})

test('text over the map beside the suggestions is at least 4.5:1', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/mekan')
  await page.getByRole('button', { name: '2 kişi', exact: true }).click()
  await page.waitForLoadState('networkidle') // eslint-disable-line playwright/no-networkidle
  await page.getByRole('button', { name: 'Bana öner' }).click()
  await expect(page.locator('.marker')).toHaveCount(3)
  await expectReadable(page, ['Sol Yan', 'Blok'])
})

for (const [width, height] of [
  [1280, 720],
  [375, 600],
] as const) {
  // eslint-disable-next-line playwright/expect-expect
  test(`text over the overview with a selected seat is at least 4.5:1, ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await openVenue(page)
    await choose(page, 'Blok', 'D Blok')
    await page.keyboard.press('Escape')
    await glide(page)
    await expectReadable(page, ['D Blok', 'Sıra 6', 'Bana öner'])
  })
}

for (const [width, height] of [
  [1440, 900],
  [390, 844],
  [320, 568],
] as const) {
  test.describe(`${width} wide`, () => {
    test.use({ viewport: { width, height } })

    for (const [name, title] of [
      [null, 'the overview'],
      ['D Blok', 'an open section'],
      ['Ayakta', 'the standing area'],
    ] as const) {
      test(`text over ${title} is at least 4.5:1`, async ({ page }) => {
        await page.goto('/mekan')
        await page.getByRole('button', { name: '3 kişi', exact: true }).click()
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await page.waitForLoadState('networkidle') // eslint-disable-line playwright/no-networkidle
        // eslint-disable-next-line playwright/no-conditional-in-test
        if (name) {
          // eslint-disable-next-line playwright/no-conditional-in-test
          if (name === 'Ayakta') await choose(page, 'Blok', 'Ayakta alan')
          else await enterSection(page, 'D')
          // The glide: the canvas is read at its end.
          await page.waitForTimeout(1000) // eslint-disable-line playwright/no-wait-for-timeout
        }
        await expectReadable(page, (width > 760 ? DESKTOP_TEXTS : PHONE_TEXTS)[title])
      })
    }
  })
}
