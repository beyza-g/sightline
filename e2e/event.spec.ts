// The event page of docs/plan.md, session 7.
import { expect, test, type Locator, type Page } from '@playwright/test'

const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }

const bar = (page: Page) => page.getByTestId('sticky-bar')
const steps = (page: Page) => page.getByTestId('step')
const scrollTo = (page: Page, y: number) => page.evaluate((top) => window.scrollTo(0, top), y)

/** Scrolls to a point, 0–1, of a section with a sticky stage. */
const scrollInto = (page: Page, name: string, progress: number) =>
  page.getByRole('region', { name }).evaluate((element, p) => {
    const ribbon = 32
    const top = element.getBoundingClientRect().top + window.scrollY - ribbon
    window.scrollTo(0, top + p * (element.clientHeight - (window.innerHeight - ribbon)))
  }, progress)

const HOURS = ['19.00', '20.00', '21.15', '~23.00']
/** The steps whose text is fully there, or -1 for one that is halfway. */
const shownHours = (page: Page) =>
  steps(page)
    .locator('.text')
    .evaluateAll((texts) =>
      texts
        .map((text, i) => [Number(getComputedStyle(text).opacity), i] as const)
        .filter(([opacity]) => opacity > 0)
        .flatMap(([opacity, i]) => (opacity === 1 ? [i] : [-1, -1])),
    )
/** The width of the words, not of their box. */
const textWidth = (locator: Locator) =>
  locator.evaluate((element) => {
    const range = document.createRange()
    range.selectNodeContents(element)
    return range.getBoundingClientRect().width
  })

async function openEvent(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('NOVA ECHO')
}

for (const [name, viewport] of Object.entries(SIZES)) {
  test.describe(name, () => {
    test.use({ viewport })
    const widths = name === 'mobile' ? [viewport.width, 320] : [viewport.width]

    test('one "Yerini seç" is on the screen at a time, and the bar fits', async ({ page }) => {
      await openEvent(page)
      const links = page.getByRole('link', { name: 'Yerini seç' })
      const onScreen = () =>
        links.evaluateAll(
          (all) =>
            all.filter((link) => {
              const { top, bottom } = link.getBoundingClientRect()
              return (
                link.checkVisibility({ visibilityProperty: true }) &&
                bottom > 32 &&
                top < innerHeight
              )
            }).length,
        )
      const end = await page.evaluate(() => document.body.scrollHeight - innerHeight)
      for (const y of [0, viewport.height * 0.5, viewport.height, viewport.height * 3, end]) {
        await scrollTo(page, y)
        await expect.poll(onScreen, `at ${y}`).toBe(1)
      }
      await expect(bar(page)).toBeInViewport({ ratio: 1 })
      await expect(bar(page)).toContainText("1.450 ₺'den")
      await expect(bar(page)).toContainText("Kısıtlı görüş 1.150 ₺'den")
      // The bar's own box can fit while what is in it runs past the screen's edge.
      for (const width of widths) {
        await page.setViewportSize({ width, height: viewport.height })
        await expect(bar(page).getByRole('link')).toBeInViewport({ ratio: 1 })
        expect(await bar(page).evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
      }
    })

    test('"Yerini seç" on the first screen opens the venue', async ({ page }) => {
      await openEvent(page)
      await page.getByRole('link', { name: 'Yerini seç' }).first().click()
      await expect(page).toHaveURL('/mekan')
      await expect(page.getByRole('dialog')).toBeVisible()
    })

    test('"Yerini seç" in the bar opens the venue at its top, and back returns', async ({
      page,
    }) => {
      await openEvent(page)
      await scrollInto(page, 'Gecenin akışı', 0.64)
      // Playwright may scroll to reach the bar while it slides in, so the click says where it was.
      await page.evaluate(() => {
        const store = () => sessionStorage.setItem('clickedAt', String(window.scrollY))
        window.addEventListener('click', store, { capture: true, once: true })
      })
      await bar(page).getByRole('link', { name: 'Yerini seç' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
      const y = await page.evaluate(() => Number(sessionStorage.getItem('clickedAt')))
      expect(y).toBeGreaterThan(viewport.height)
      await page.goBack()
      await expect(bar(page)).toBeVisible()
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(y, -1)
    })

    test('scrolling goes through the four hours', async ({ page }) => {
      await openEvent(page)
      for (const [i, progress] of [0.05, 0.361, 0.639, 1].entries()) {
        await scrollInto(page, 'Gecenin akışı', progress)
        await expect.poll(() => shownHours(page)).toEqual([i])
        // Its photo has loaded and shows, through every box around it.
        const shows = () =>
          steps(page)
            .nth(i)
            .locator('img')
            .evaluate((img: HTMLImageElement) => {
              let opacity = img.naturalWidth ? 1 : 0
              for (let at: Element | null = img; at; at = at.parentElement) {
                opacity *= Number(getComputedStyle(at).opacity)
              }
              return opacity
            })
        await expect.poll(shows).toBe(1)
        await expect(page.locator('.mark.passed')).toHaveCount(i + 1)
        await expect(page.locator('.mark.now')).toHaveText(HOURS[i]!)
      }
    })

    test('one hour is readable wherever the scroll stops', async ({ page }) => {
      await openEvent(page)
      // The scene follows the scroll once ScrollTrigger is there.
      await scrollInto(page, 'Gecenin akışı', 1)
      await expect.poll(() => shownHours(page)).toEqual([3])
      for (let stop = 0; stop < 40; stop++) {
        const progress = stop / 39
        const hour = [2 / 9, 1 / 2, 7 / 9].filter((midpoint) => progress > midpoint).length
        await scrollInto(page, 'Gecenin akışı', progress)
        await expect.poll(() => shownHours(page), `stop ${stop}`).toEqual([hour])
      }
    })

    test('no two hours are readable at once, down and back up', async ({ page }) => {
      await openEvent(page)
      await scrollInto(page, 'Gecenin akışı', 0)
      await expect.poll(() => shownHours(page)).toEqual([0])
      const story = page.getByRole('region', { name: 'Gecenin akışı' })
      const { overlap, hours } = await story.evaluate(async (section) => {
        const texts = [...section.querySelectorAll('.text')]
        const start = window.scrollY
        const length = section.clientHeight - (window.innerHeight - 32)
        const result = { overlap: 0, hours: new Set<number>() }
        const began = performance.now()
        // Down and up twice, with the turns in the middle of a change.
        for (let t = 0; t < 1; t = (performance.now() - began) / 3000) {
          window.scrollTo(0, start + length * (0.5 - 0.5 * Math.cos(t * 4 * Math.PI)))
          await new Promise(requestAnimationFrame)
          const opacity = texts.map((text) => Number(getComputedStyle(text).opacity))
          opacity.forEach((value, i) => value > 0.9 && result.hours.add(i))
          result.overlap = Math.max(result.overlap, opacity.sort((a, b) => b - a)[1]!)
        }
        return { overlap: result.overlap, hours: result.hours.size }
      })
      expect(hours).toBeGreaterThan(1)
      expect(overlap).toBeLessThan(0.05)
    })

    test('one caption shows at each place of the preview', async ({ page }) => {
      await openEvent(page)
      const captions = page.getByRole('region', { name: 'Almadan önce' }).getByRole('listitem')
      for (const [i, progress] of [0.05, 0.42, 1].entries()) {
        await scrollInto(page, 'Almadan önce', progress)
        for (const other of [0, 1, 2]) {
          await expect(captions.nth(other)).toHaveCSS('opacity', other === i ? '1' : '0')
        }
        // The bar does not cover it.
        const caption = (await captions.nth(i).locator('.caption').boundingBox())!
        const text = (await captions.nth(i).locator('span').boundingBox())!
        const over = (await bar(page).boundingBox())!
        const isAbove = caption.y + caption.height <= over.y
        const isBeside = text.x + (await textWidth(captions.nth(i).locator('span'))) <= over.x
        expect(isAbove || isBeside).toBe(true)
      }
    })

    test('no sideways scrolling', async ({ page }) => {
      await openEvent(page)
      const extra = () =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth
      expect(await page.evaluate(extra)).toBe(0)
    })
  })
}

test('the page is about 5.6 screens long on a phone', async ({ page }) => {
  await page.setViewportSize(SIZES.mobile)
  await openEvent(page)
  const screens = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight)
  expect(screens).toBeGreaterThan(5.2)
  expect(screens).toBeLessThan(6)
})

test('desktop: the bar shows once the hero is gone', async ({ page }) => {
  await page.setViewportSize(SIZES.desktop)
  await openEvent(page)
  await expect(bar(page)).toBeHidden()
  await scrollTo(page, 860)
  await expect(bar(page)).toBeHidden()
  await scrollTo(page, 875)
  await expect(bar(page)).toBeInViewport({ ratio: 1 })
  await scrollTo(page, 0)
  await expect(bar(page)).toBeHidden()
})

for (const [width, height] of [
  [390, 844],
  [390, 664],
  [320, 568],
  [761, 900],
  [1440, 900],
] as const) {
  test(`the first screen has every fact at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    // The end of the entrance.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openEvent(page)
    const hero = page.locator('.hero')
    const isPhone = width <= 760
    // eslint-disable-next-line playwright/no-conditional-in-test
    const priced = isPhone ? bar(page) : hero
    const parts = [
      page.getByRole('heading', { level: 1 }),
      hero.getByText('12 Haziran 2027, Cumartesi').last(),
      hero.getByText('Yamaç Açıkhava, İstanbul'),
      hero.getByText("21.15'te sahnede"),
      priced.getByText("1.450 ₺'den"),
      priced.getByRole('link', { name: 'Yerini seç' }),
    ]
    for (const part of parts) await expect(part).toBeInViewport({ ratio: 1 })

    const boxes = await Promise.all(
      [page.locator('h1'), hero.locator('.bottom'), page.locator('.scene')].map((part) =>
        part.boundingBox(),
      ),
    )
    const [name, facts, scene] = boxes.map((box) => ({ ...box!, bottom: box!.y + box!.height }))
    expect(name!.bottom).toBeLessThanOrEqual(facts!.y)
    expect(facts!.x + facts!.width).toBeLessThanOrEqual(width)
    // eslint-disable-next-line playwright/no-conditional-in-test
    if (isPhone) {
      // eslint-disable-next-line playwright/no-conditional-expect
      expect(facts!.bottom).toBeLessThanOrEqual((await bar(page).boundingBox())!.y)
      // The portrait photo covers its box from the bottom, and its bright screen ends at 53%.
      const photo = Math.max(scene!.height, (width * 1466) / 1000)
      // eslint-disable-next-line playwright/no-conditional-expect
      expect(name!.y).toBeGreaterThanOrEqual(scene!.bottom - photo * 0.47)
    }
  })
}

test('the preview draws while it is on screen and rests when it is not', async ({ page }) => {
  await page.addInitScript(() => {
    const counter = window as unknown as { draws: number }
    counter.draws = 0
    const original = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (...args: unknown[]) {
      if (this.canvas.isConnected) counter.draws++
      return Reflect.apply(original, this, args)
    }
  })
  const draws = () => page.evaluate(() => (window as unknown as { draws: number }).draws)
  await openEvent(page)
  await scrollInto(page, 'Almadan önce', 0.2)
  await expect.poll(draws).toBeGreaterThan(0)
  const first = await draws()
  await scrollInto(page, 'Almadan önce', 0.6)
  await expect.poll(draws).toBeGreaterThan(first)

  await scrollInto(page, 'Gecenin akışı', 0.5)
  await page.waitForTimeout(300) // eslint-disable-line playwright/no-wait-for-timeout
  const resting = await draws()
  await scrollInto(page, 'Gecenin akışı', 0.2)
  await page.waitForTimeout(300) // eslint-disable-line playwright/no-wait-for-timeout
  expect(await draws()).toBe(resting)
})

test('reduced motion: no entrance, no sticky scenes, every step in the page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openEvent(page)
  await expect(page.locator('.word').first()).not.toHaveAttribute('style', /.+/)
  for (const step of await steps(page).all()) {
    await step.scrollIntoViewIfNeeded()
    await expect(step.getByRole('heading')).toBeInViewport()
    await expect(step.getByRole('heading').locator('..')).toHaveCSS('opacity', '1')
  }
  const preview = page.getByRole('region', { name: 'Almadan önce' })
  await preview.scrollIntoViewIfNeeded()
  await expect(preview.getByRole('img')).toHaveCount(3)
  await expect(preview.locator('.stage')).toHaveCSS('position', 'static')
})
