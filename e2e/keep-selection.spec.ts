// Zooming out never cancels the selection (ADR-19): the overview with a selected seat.
import { expect, test, type Page } from '@playwright/test'

import {
  boxOf,
  choose,
  enterSection,
  expectOverview,
  expectSection,
  focusSeats,
  glide,
  handle,
  menu,
  openVenue,
  panel,
  proceedButton,
  suggestion,
  title,
} from './helpers'

const SEAT = 'D Blok, sıra 6, koltuk 9–10'
const WHITE = 'rgb(255, 255, 255)'
const suggest = (page: Page) => page.getByRole('button', { name: 'Bana öner' })
const clear = (page: Page) => panel(page).getByRole('button', { name: 'Seçimi kapat' })
const overviewButton = (page: Page) =>
  page.locator('.actions').getByRole('button', { name: 'Tüm mekân' })

/** Keeps the boxes of the labels of the last drawn map: they are its last 14 rounded boxes. */
async function watchLabels(page: Page) {
  await page.addInitScript(() => {
    const boxes: number[][] = []
    Object.assign(window, { labelBoxes: boxes })
    const { prototype } = CanvasRenderingContext2D
    const draw = prototype.roundRect
    prototype.roundRect = function (x, y, w, h, radii) {
      if (this.canvas.closest('.map')) {
        boxes.push([x, y, w, h])
        if (boxes.length > 14) boxes.shift()
      }
      draw.call(this, x, y, w, h, radii)
    }
  })
}
/** The controls that cover a label, by their class. */
const covering = (page: Page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('.map canvas')!.getBoundingClientRect()
    const labels = (window as unknown as { labelBoxes: number[][] }).labelBoxes
    if (labels.length !== 14) return ['no labels']
    return [...document.querySelectorAll('.header > *, .bottom-sheet, .seat-card, .zoom, .actions')]
      .filter((element) => {
        const box = element.getBoundingClientRect()
        return labels.some(([x = 0, y = 0, w = 0, h = 0]) => {
          const [left, top] = [canvas.left + x, canvas.top + y]
          return left < box.right && box.left < left + w && top < box.bottom && box.top < top + h
        })
      })
      .map((element) => element.className)
  })

/** D Blok with a seat, open. */
async function selectSeat(page: Page, size = 2) {
  await openVenue(page, size)
  await choose(page, 'Blok', size === 8 ? 'F Blok' : 'D Blok')
  await expect(panel(page)).toBeVisible()
  await glide(page)
}

for (const viewport of [
  { width: 390, height: 675 },
  { width: 1440, height: 800 },
]) {
  const isPhone = viewport.width < 760

  test.describe(`the selection on the overview, ${viewport.width} px`, () => {
    test.use({ viewport, hasTouch: isPhone })

    test('every way to zoom out keeps it', async ({ page }) => {
      await selectSeat(page)
      const canvas = (await page.locator('.map canvas').boundingBox())!
      const ways: [name: string, way: () => Promise<void>][] = [
        ['"Tüm mekân"', () => overviewButton(page).click()],
        ['Esc', () => page.keyboard.press('Escape')],
        ['Back', async () => void (await page.goBack())],
        [
          '−',
          async () => {
            // A phone has a step or two on the way.
            await expect(async () => {
              await page.getByRole('button', { name: 'Uzaklaştır' }).click()
              await expect(overviewButton(page)).toHaveCount(0, { timeout: 400 })
            }).toPass()
          },
        ],
        [
          'the wheel',
          async () => {
            await page.mouse.move(canvas.x + canvas.width * 0.2, canvas.y + 120)
            await expect(async () => {
              await page.mouse.wheel(0, 400)
              await expect(overviewButton(page)).toHaveCount(0, { timeout: 400 })
            }).toPass()
          },
        ],
      ]
      // eslint-disable-next-line playwright/no-conditional-in-test
      if (isPhone) {
        ways.push(['←', () => page.locator('.header .back').click()])
      }
      for (const [name, way] of ways) {
        await test.step(name, async () => {
          await way()
          await expectOverview(page, 'D Blok')
          await expect(menu(page, 'Sıra')).toContainText('Sıra 6')
          await expect(menu(page, 'Koltuk')).toContainText('9–10')
          await expect(title(page)).toHaveText(SEAT)
          await expect(proceedButton(page)).toBeVisible()
          // Blok ▾ leads back to the same seat.
          await choose(page, 'Blok', 'D Blok')
          await expect(overviewButton(page)).toBeVisible()
          await expect(title(page)).toHaveText(SEAT)
          await glide(page)
        })
      }
    })

    test('Back, Forward and a reload', async ({ page }) => {
      await selectSeat(page)
      await page.goBack()
      await expectOverview(page, 'D Blok')
      await page.goForward()
      await expect(overviewButton(page)).toBeVisible()
      await expect(title(page)).toHaveText(SEAT)
      await page.goBack()
      await expectOverview(page, 'D Blok')
      await page.reload()
      await expect(title(page)).toHaveText(SEAT)
      await expectOverview(page, 'D Blok')

      await proceedButton(page).click()
      await expect(page).toHaveURL('/ozet')
      await page.goBack()
      await expectOverview(page, 'D Blok')
      await expect(title(page)).toHaveText(SEAT)
    })

    test('✕ clears the seat, the selectors and the sheet or card', async ({ page }) => {
      await selectSeat(page)
      await overviewButton(page).click()
      await expect(menu(page, 'Blok')).toBeFocused()
      await expect(page.getByTestId('selected-place')).toHaveText(
        `Tüm mekân. Seçili yer: ${SEAT}, 4.900 ₺`,
      )
      await clear(page).focus()
      await page.keyboard.press('Enter')
      await expectOverview(page)
      await expect(panel(page)).toHaveCount(0)
      await expect(page.getByTestId('selected-place')).toBeEmpty()
      await expect(menu(page, 'Blok')).toBeFocused()
      await expect(
        page.getByText(isPhone ? 'ya da bir bölüme dokun, yaklaş' : 'Nereden izlemek istersin?'),
      ).toBeVisible()
      await expect(suggest(page)).not.toHaveCSS('background-color', WHITE)
      // Forward opens the section again, but not the seat.
      await page.goForward()
      await expectSection(page, 'D Blok')
      await expect(panel(page)).toHaveCount(0)
    })

    test('"Bana öner" is white, and closing it returns to the overview', async ({ page }) => {
      await selectSeat(page)
      await overviewButton(page).click()
      await page.mouse.move(viewport.width / 2, 100) // off the button, which has a hover colour
      await expect(suggest(page)).toHaveCSS('background-color', WHITE)
      await suggest(page).focus()
      await page.keyboard.press('Enter')
      await expect(suggestion(page, 'Dengeli')).toBeVisible()
      await page.keyboard.press('Escape')
      await expectOverview(page, 'D Blok')
      await expect(suggest(page)).toBeFocused()
      await expect(title(page)).toHaveText(SEAT)
    })

    test('a new group size stays on the overview', async ({ page }) => {
      await selectSeat(page)
      await overviewButton(page).click()
      // eslint-disable-next-line playwright/no-conditional-in-test
      if (isPhone) await choose(page, 'Kişi sayısı', '3 kişi')
      else await page.getByRole('button', { name: 'Bir kişi artır' }).click()
      await expect(title(page)).toContainText('D Blok, sıra 6')
      await expect(title(page)).not.toHaveText(SEAT)
      await expectOverview(page, 'D Blok')
    })
  })
}

for (const [width, height] of [
  [390, 675],
  [375, 600],
  [1440, 800],
  [1280, 720],
  [1000, 720],
  [780, 700],
] as const) {
  for (const size of [2, 8]) {
    test(`no price is covered at ${width}×${height}, for ${size}`, async ({ page }) => {
      await watchLabels(page)
      await page.setViewportSize({ width, height })
      await selectSeat(page, size)
      await page.keyboard.press('Escape')
      await expectOverview(page, size === 8 ? 'F Blok' : 'D Blok')
      await glide(page)
      expect(await covering(page)).toEqual([])
      await expect(proceedButton(page)).toBeInViewport({ ratio: 1 })
      await expect(clear(page)).toBeInViewport({ ratio: 1 })
      await expect(suggest(page)).toBeInViewport({ ratio: 1 })
      // Nothing in the top bar is cut.
      const bar = page.locator('.header')
      expect(await bar.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
    })
  }
}

test.describe('the sheet on a phone', () => {
  test.use({ viewport: { width: 390, height: 675 }, hasTouch: true })

  const height = async (page: Page) =>
    Math.round(675 - (await panel(page).locator('.body').boundingBox())!.y)

  test('is small, and its handle goes back to the seat', async ({ page }) => {
    await selectSeat(page)
    const half = await height(page)
    await overviewButton(page).click()
    await expect.poll(() => height(page)).toBe(166)
    await expect(page.getByText('ya da bir bölüme dokun, yaklaş')).toHaveCount(0)
    const [cross, head] = [await boxOf(clear(page)), await boxOf(handle(page))]
    expect(Math.min(cross.width, cross.height)).toBeGreaterThanOrEqual(44)
    expect(cross.y + cross.height).toBeLessThanOrEqual(head.y + head.height)

    await handle(page).press('Enter')
    await expect(overviewButton(page)).toBeVisible()
    await expect.poll(() => height(page)).toBe(half)
    await expect(handle(page)).toBeFocused()
    await expect(clear(page)).toHaveCount(0)
    await expect(title(page)).toHaveText(SEAT)
  })

  test('the height in the section comes back, and the focus is never in a hidden part', async ({
    page,
  }) => {
    await selectSeat(page)
    await handle(page).press('ArrowUp')
    await expect(handle(page)).toHaveAccessibleName('Paneli küçült')
    await panel(page).getByRole('button', { name: 'Detaylar' }).focus()
    await page.keyboard.press('Escape')
    await expectOverview(page, 'D Blok')
    await expect.poll(() => height(page)).toBe(166)
    await expect(menu(page, 'Blok')).toBeFocused()
    await choose(page, 'Blok', 'D Blok')
    await expect(handle(page)).toHaveAccessibleName('Paneli küçült')
  })

  test('a tap on the seat goes back to it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await selectSeat(page)
    await overviewButton(page).click()
    await glide(page)
    // The amber of the seat: the largest patch of it on the map is the seat itself.
    const at = await page.locator('.map canvas').evaluate((canvas: HTMLCanvasElement) => {
      const { data, width } = canvas
        .getContext('2d')!
        .getImageData(0, canvas.height * 0.3, canvas.width, canvas.height * 0.4)
      const points: [number, number][] = []
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!]
        if (r > 245 && g > 150 && g < 200 && b < 70) points.push([(i / 4) % width, i / 4 / width])
      }
      const box = canvas.getBoundingClientRect()
      const k = box.width / canvas.width
      const middle = points[points.length >> 1]
      return middle && [box.x + middle[0] * k, box.y + (middle[1] + canvas.height * 0.3) * k]
    })
    await page.touchscreen.tap(at![0]!, at![1]!)
    await expect(overviewButton(page)).toBeVisible()
    await expect(title(page)).toHaveText(SEAT)
  })
})

test.describe('the card on desktop', () => {
  test.use({ viewport: { width: 1280, height: 720 } })

  test('has the place, rating, price and the way back to the seat', async ({ page }) => {
    await selectSeat(page)
    await overviewButton(page).click()
    const card = page.locator('.seat-card')
    await expect(card).toContainText('Mükemmel görüş')
    await expect(card).toContainText('4.900 ₺')
    await expect(card.locator('.bars i.on')).toHaveCount(3)
    await expect(proceedButton(page)).toHaveText('Bu 2 yerle devam et')
    await expect(page.locator('.panel')).toHaveCount(0)
    await expect(page.getByText('Nereden izlemek istersin?')).toHaveCount(0)
    await card.getByRole('button', { name: 'Koltuğa dön' }).focus()
    await page.keyboard.press('Enter')
    await expect(card).toHaveCount(0)
    await expect(page.locator('.panel')).toBeFocused()
    await expect(title(page)).toHaveText(SEAT)
  })
})

// "Devam et" is there whenever a seat is selected.
for (const viewport of [
  { width: 390, height: 675 },
  { width: 375, height: 600 },
  { width: 320, height: 568 },
  { width: 1440, height: 800 },
  { width: 1280, height: 720 },
  { width: 780, height: 700 },
]) {
  const isPhone = viewport.width <= 760

  test.describe(`another open section, ${viewport.width} px`, () => {
    test.use({ viewport, hasTouch: isPhone })
    const holder = (page: Page) => page.locator(isPhone ? '.seat-bar' : '.seat-card')
    const back = (page: Page) => holder(page).getByRole('button', { name: /^Koltuğa dön/ })

    /** A seat in D, and C open. */
    async function openC(page: Page) {
      await selectSeat(page)
      await enterSection(page, 'C')
      await expect(holder(page)).toBeVisible()
    }

    test('the bar or card has the place, and covers no control', async ({ page }) => {
      await openC(page)
      await page.mouse.move(viewport.width / 2, 100)
      await expect(page.locator('.bottom-sheet, .panel')).toHaveCount(0)
      await expect(holder(page)).toContainText(/D Blok.*4\.900 ₺/)
      await expect(holder(page)).toContainText(/Sıra 6, koltuk 9–10/i)
      await expect(page.locator('p.price')).toContainText('Kişi başı 2.450 ₺')
      await expect(page.locator('.legend')).toHaveCount(isPhone ? 0 : 1)
      await expect(suggest(page)).toHaveCSS('background-color', WHITE)
      await expect(page.getByTestId('selected-place')).toHaveText(
        `C Blok. Seçili yer: ${SEAT}, 4.900 ₺`,
      )
      const problems = await page.evaluate(() => {
        const boxes = [
          ...document.querySelectorAll(
            '.seat-bar, .seat-card, .header > *, .zoom, .actions > *, p.price, .legend',
          ),
        ].map((e) => ({ name: e.className, box: e.getBoundingClientRect() }))
        const overlaps = boxes.flatMap((a, i) =>
          boxes
            .slice(i + 1)
            .filter(
              ({ box }) =>
                box.left < a.box.right &&
                a.box.left < box.right &&
                box.top < a.box.bottom &&
                a.box.top < box.bottom,
            )
            .map((b) => `${a.name} / ${b.name}`),
        )
        const cut = [
          ...document.querySelectorAll(
            '.seat-bar :is(button, span, strong), .seat-card :is(h2, p, button)',
          ),
        ]
          .filter((e) => !e.closest('.sr-only') && e.clientWidth && e.scrollWidth > e.clientWidth)
          .map((e) => `cut: ${e.className}`)
        return [...overlaps, ...cut]
      })
      expect(problems).toEqual([])
      await expect(proceedButton(page)).toBeInViewport({ ratio: 1 })
      // The camera leaves 64 px for the bar (mapView.spec.ts) or the width of the card.
      const box = await boxOf(holder(page))

      expect(isPhone ? box.height : box.width).toBeLessThanOrEqual(isPhone ? 64 : 335)
    })

    test('leads on, and back to the seat', async ({ page }) => {
      await openC(page)
      await proceedButton(page).click()
      await expect(page).toHaveURL('/ozet')
      await page.goBack()
      await expectSection(page, 'C Blok')
      await expect(holder(page)).toBeVisible()
      await back(page).focus()
      await page.keyboard.press('Enter')
      await expectSection(page, 'D Blok')
      await expect(holder(page)).toHaveCount(0)
      await expect(title(page)).toHaveText(SEAT)
      await expect(panel(page)).toBeFocused()
      // C was replaced: Back zooms out.
      await page.goBack()
      await expectOverview(page, 'D Blok')
    })

    test('✕ clears only the selection', async ({ page }) => {
      await openC(page)
      await clear(page).focus()
      await page.keyboard.press('Enter')
      await expect(holder(page)).toHaveCount(0)
      await expectSection(page, 'C Blok')
      await expect(menu(page, 'Blok')).toBeFocused()
      await expect(page.locator('.legend')).toBeVisible()
      await expect(suggest(page)).not.toHaveCSS('background-color', WHITE)
      await expect(page.getByTestId('selected-place')).toBeEmpty()
      await overviewButton(page).click()
      await expectOverview(page)
    })

    test('a seat chosen there replaces it, and zooming out keeps it', async ({ page }) => {
      await openC(page)
      await overviewButton(page).click()
      await expectOverview(page, 'D Blok')
      await expect(title(page)).toHaveText(SEAT)
      await enterSection(page, 'C')
      // By keyboard, to the first place that fits.
      await focusSeats(page)
      await expect(async () => {
        await page.keyboard.press('ArrowRight')
        await page.keyboard.press('Enter')
        await expect(holder(page)).toHaveCount(0, { timeout: 200 })
      }).toPass()
      await expect(title(page)).toContainText('C Blok')
      await expect(page.locator('.bottom-sheet, .panel')).toBeVisible()
    })
  })
}
