// Summary and confirmation, docs/plan.md, session 7.
import { expect, test, type Locator, type Page } from '@playwright/test'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

import {
  answerSize,
  boxOf,
  choose,
  expectSection,
  glide,
  openSection,
  panel,
  pickSeat,
  proceedButton,
  suggestion,
  title,
} from './helpers'

/** The part of the map that the seat panel does not cover. */
const MAP = { x: 0, y: 150, width: 580, height: 600 }

/** How many pixels differ between two screenshots of one size. */
function differing(a: Buffer, b: Buffer) {
  const [one, two] = [PNG.sync.read(a), PNG.sync.read(b)]
  return pixelmatch(one.data, two.data, undefined, one.width, one.height, { threshold: 0.1 })
}

/** From the event page to three seats on D7. */
async function selectD7(page: Page) {
  await page.goto('/')
  await page.getByRole('link', { name: 'Yerini seç' }).first().click()
  await answerSize(page)
  await openSection(page, 'D')
  await pickSeat(page)
  await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 3–5')
}

type Kept = { seat: string } | { x: number; y: number }
const PLACES: [name: string, size: number, place: Kept][] = [
  ['2 people', 2, { seat: 'C8-11' }],
  ['8 people', 8, { seat: 'I12-5' }],
  ['a restricted seat', 2, { seat: 'L1-8' }],
  ['the standing area', 8, { x: 0, y: 5 }],
]

/** The summary of a place, through the state that the tab keeps. */
async function openSummary(page: Page, size: number, place: Kept) {
  await page.goto('/')
  await page.evaluate(
    ([people, kept]) =>
      sessionStorage.setItem(
        'sightline-flow',
        JSON.stringify({
          size: people,
          asked: true,
          sectionId: 'seat' in kept ? kept.seat[0] : 'P',
          lines: false,
          sheet: 'half',
          place: kept,
        }),
      ),
    [size, place] as const,
  )
  await page.goto('/ozet')
  await expect(page).toHaveURL('/ozet')
  await expect(page.locator('.choice')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** What scrolls, and every text that does not fit its box. */
const problems = (page: Page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement
    return {
      scroll: [scrollWidth - clientWidth, scrollHeight - clientHeight],
      cut: [...document.querySelectorAll('.choice :not(.sr-only)')]
        .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1)
        .map((e) => e.className || e.tagName),
    }
  })

/** Between the groups of the card that are shown. */
const gapsOf = (page: Page) =>
  page.locator('.choice .card > *').evaluateAll((all) => {
    const shown = all.map((e) => e.getBoundingClientRect()).filter((r) => r.height)
    return shown.slice(1).map((r, i) => r.top - shown[i]!.bottom)
  })

/** The parts of the card that a low window can leave out. A plan under 60 px is an error. */
const shownParts = (page: Page) =>
  page.evaluate(() => {
    const height = (part: string) =>
      document.querySelector(`.choice ${part}`)!.getBoundingClientRect().height
    const plan = height('.plan')
    const parts = [plan && (plan > 59 ? 'plan' : `plan of ${plan}px`), height('.hours') && 'times']
    return parts.filter(Boolean).join(', ')
  })

const proceed = (page: Page) => proceedButton(page).click()

test.describe('desktop', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('the whole flow, from the event to the demo ticket and back', async ({ page }) => {
    await selectD7(page)
    await proceed(page)

    await expect(page).toHaveURL('/ozet')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Her şey tamam mı?')
    const summary = page.getByRole('article')
    await expect(summary).toContainText('D Blok, sıra 7, koltuk 3–5')
    await expect(summary.getByRole('img', { name: /sahne görünümü/ })).toBeVisible()
    await expect(summary.getByRole('img', { name: /Mekân planında/ })).toBeVisible()
    await expect(summary).toContainText('NOVA ECHO')
    await expect(summary).toContainText('3 kişi, yan yana')
    await expect(summary).toContainText('12 Haziran 2027, Cumartesi · Yamaç Açıkhava')
    await expect(summary.getByText('Sahnede 21.15')).toBeHidden()
    await expect(
      summary.getByRole('list', { name: 'Gecenin saatleri' }).getByRole('listitem'),
    ).toHaveText([/19\.00\s*Kapılar/, /20\.00\s*Ön grup/, /21\.15\s*NOVA ECHO/, /~23\.00\s*Bitiş/])
    await expect(summary.locator('dl > div')).toHaveText([
      /3 bilet\s*6\.909 ₺/,
      /Hizmet bedeli\s*441 ₺/,
      /Toplam\s*7\.350 ₺/,
    ])
    await expect(summary).toContainText('Ödeme alınmaz, gerçek bilet düzenlenmez.')

    await page.getByRole('button', { name: 'Demoyu tamamla' }).click()
    await expect(page).toHaveURL('/onay')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Artık ne göreceğini biliyorsun.',
    )
    const ticket = page.getByRole('article', { name: 'Demo bilet' })
    await expect(ticket.locator('dd')).toHaveText(['D Blok', '7', '3–5'])
    await expect(ticket).toContainText('Demo bilet, girişte geçerli değildir')

    await page.getByRole('button', { name: 'Baştan başla' }).click()
    await expect(page).toHaveURL('/')
    await page.getByRole('link', { name: 'Yerini seç' }).first().click()
    await expect(page.getByRole('dialog', { name: 'Kaç kişisiniz?' })).toBeVisible()
  })

  test('"Yeri değiştir" keeps the group and the zoom', async ({ page }) => {
    await selectD7(page)
    const shot = async () => {
      await page.mouse.move(5, 5)
      await glide(page)
      return page.screenshot({ clip: MAP })
    }
    const before = await shot()

    await proceed(page)
    await page.getByRole('link', { name: 'Yeri değiştir' }).click()

    await expect(page).toHaveURL('/mekan')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expectSection(page, 'D Blok')
    await expect(panel(page).getByRole('heading')).toHaveText('D Blok, sıra 7, koltuk 3–5')
    await expect(page.getByRole('button', { name: 'Bir kişi artır' })).toBeVisible()
    // The same picture of the map: same camera, same group.
    // The limit of ADR-3, for anti-aliasing. A moved camera differs by thousands.
    await expect
      .poll(async () => differing(before, await shot()))
      .toBeLessThanOrEqual(MAP.width * MAP.height * 0.0005)
  })

  test('a reload keeps the choice, and "Baştan başla" clears it', async ({ page }) => {
    await selectD7(page)
    await page.reload()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(panel(page).getByRole('heading')).toHaveText('D Blok, sıra 7, koltuk 3–5')
    await proceed(page)
    await expect(page).toHaveURL('/ozet')
    await page.reload()
    await expect(page).toHaveURL('/ozet')
    await expect(page.getByRole('article')).toContainText('D Blok, sıra 7, koltuk 3–5')

    await page.getByRole('button', { name: 'Demoyu tamamla' }).click()
    await page.getByRole('button', { name: 'Baştan başla' }).click()
    await expect(page).toHaveURL('/')
    await page.goto('/mekan')
    await expect(page.getByRole('dialog', { name: 'Kaç kişisiniz?' })).toBeVisible()
  })

  for (const [width, height, view] of [
    [1440, 800, [824, 615]],
    [1280, 720, [808, 535]],
  ] as const) {
    for (const [name, size, place] of PLACES) {
      test(`the summary fits ${width}×${height}, ${name}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await openSummary(page, size, place)
        const box = (selector: string) => boxOf(page.locator(selector))
        const { width: w, height: h } = await box('.choice .view')
        expect([Math.round(w), Math.round(h)]).toEqual(view)
        // Nothing is under the view, and the card is as high.
        const card = await box('.choice .card')
        expect(card).toMatchObject({ y: 157, width: 384 })
        expect(Math.abs(card.height - view[1])).toBeLessThanOrEqual(0.5)
        expect(await box('.choice .complete')).toMatchObject({ width: 328, height: 56 })
        // The place in one line and the night at the top, the price and the button at the bottom.
        const end = (b: { y: number; height: number }) => b.y + b.height
        expect((await box('.choice h2')).height).toBeLessThan(40)
        expect((await box('.choice h2')).y - card.y).toBeLessThan(25)
        expect(end(card) - end(await box('.choice .note'))).toBeLessThan(25)
        const gaps = await gapsOf(page)
        expect(Math.min(...gaps)).toBeGreaterThan(13)
        expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.5)
        await expect(page.locator('.choice .hours')).toBeVisible()
        expect(await problems(page)).toEqual({ scroll: [0, 0], cut: [] })
      })
    }
  }

  test('in a low window the plan goes first, then the times, and never the price', async ({
    page,
  }) => {
    for (const [name, size, place] of PLACES) {
      await page.setViewportSize({ width: 1280, height: 900 })
      await openSummary(page, size, place)
      const steps = new Set<string>()
      for (let height = 900; height >= 610; height -= 14) {
        await page.setViewportSize({ width: 1280, height })
        steps.add(await shownParts(page))
        // The start is there once: in the times, or else in the date.
        await expect(
          page.locator('.choice').getByText('21.15').filter({ visible: true }),
        ).toHaveCount(1)
        // The groups never touch, and nothing scrolls, so the price and the button are there.
        const at = `${name} at ${height}`
        expect(Math.min(...(await gapsOf(page))), at).toBeGreaterThan(13)
        expect(await problems(page), at).toEqual({ scroll: [0, 0], cut: [] })
        for (const part of ['.price', '.complete']) {
          await expect(page.locator(`.choice ${part}`)).toBeInViewport({ ratio: 1 })
        }
      }
      expect([...steps], name).toEqual(['plan, times', 'times', ''])
    }
  })

  test('the date has the start when a low window hides the times', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await openSummary(page, 2, { seat: 'C8-11' })
    const lines = page.locator('.choice .when').filter({ visible: true })
    await expect(lines).toHaveText(['12 Haziran 2027, Cumartesi · Yamaç Açıkhava'])
    await page.setViewportSize({ width: 1280, height: 640 })
    await expect(page.locator('.choice .hours')).toBeHidden()
    await expect(lines).toHaveText(['12 Haziran 2027, Cumartesi · Sahnede 21.15', 'Yamaç Açıkhava'])
  })

  for (const [width, inColumns] of [
    [1024, true],
    [1023, false],
    [761, false],
  ] as const) {
    test(`the summary of a restricted seat fits ${width}×720`, async ({ page }) => {
      await page.setViewportSize({ width, height: 720 })
      await openSummary(page, 2, { seat: 'L1-8' })
      await expect(page.locator('.choice .plan')).toHaveCount(inColumns ? 1 : 0)
      await expect(page.getByRole('button', { name: 'Demoyu tamamla' })).toBeInViewport({
        ratio: 1,
      })
      expect(await problems(page)).toEqual({ scroll: [0, 0], cut: [] })
    })
  }

  for (const [width, height, view, top] of [
    [1440, 800, 516, 544],
    [1280, 720, 458, 464],
  ] as const) {
    for (const size of [2, 8]) {
      test(`the ticket is under the stage at ${width}×${height}, for ${size}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.setViewportSize({ width, height })
        await page.goto('/mekan')
        await answerSize(page, size)
        await page.getByRole('button', { name: 'Bana öner' }).click()
        await suggestion(page, 'En iyi görüş').click()
        await proceed(page)
        await page.getByRole('button', { name: 'Demoyu tamamla' }).click()

        const box = (selector: string) => boxOf(page.locator(selector))
        expect(await box('.scene .view')).toMatchObject({ y: 32, width })
        expect(Math.abs((await box('.scene .view')).height - view)).toBeLessThan(1)
        expect(await box('.pass')).toMatchObject({ y: top, width: 580, height: 220 })
        expect(await box('.stub')).toMatchObject({ width: 124, height: 220 })
        expect(await box('.again')).toMatchObject({ width: 220, height: 54 })
        // Two lines, and the demo note on one that can be read.
        expect(Math.round((await box('h1')).height / 38)).toBe(2)
        const note = page.locator('.pass .note')
        expect((await note.boundingBox())!.height).toBeLessThan(20)
        expect(
          await note.evaluate((e) => parseFloat(getComputedStyle(e).fontSize)),
        ).toBeGreaterThanOrEqual(13)
        const cut = await page
          .locator('.pass .body, .pass .stub')
          .evaluateAll((all) =>
            all.map((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight]),
          )
        expect(cut).toEqual([
          [0, 0],
          [0, 0],
        ])
        expect(
          await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
        ).toBe(0)

        // Without room beside it, the same ticket with the title over it and the button under it.
        await page.setViewportSize({ width: 1000, height: 720 })
        expect(await box('.pass')).toMatchObject({ width: 580, height: 220 })
        expect((await box('h1')).y).toBeLessThan((await box('.pass')).y)
        await expect(page.locator('.again')).toBeInViewport({ ratio: 1 })
      })
    }
  }

  test('with reduced motion the ticket is there at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await selectD7(page)
    await proceed(page)
    await page.getByRole('button', { name: 'Demoyu tamamla' }).click()
    const ticket = page.getByRole('article', { name: 'Demo bilet' })
    await expect(ticket).toBeInViewport({ ratio: 0.99 })
    expect(await ticket.getAttribute('style')).toBeNull()
  })
})

test.describe('mobile, 390 px', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('the whole flow, with the total and the button on the screen', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Yerini seç' }).first().click()
    await answerSize(page)
    await choose(page, 'Blok', 'D Blok')
    await choose(page, 'Sıra', 'Sıra 7')
    await proceed(page)

    await expect(page).toHaveURL('/ozet')
    const finish = page.getByRole('button', { name: 'Demoyu tamamla' })
    const total = page.locator('.choice .price dd').last()
    await expect(finish).toBeInViewport({ ratio: 1 })
    await expect(total).toBeInViewport({ ratio: 1 })
    // A high screen: the view has what the words leave.
    const view = (await page.getByRole('img', { name: /sahne görünümü/ }).boundingBox())!
    expect(view.height).toBeGreaterThanOrEqual(340)
    // The split adds up to the total.
    const amount = async (row: Locator) => Number((await row.innerText()).replace(/\D/g, ''))
    const [tickets, fee] = await page.getByRole('article').locator('dd').all()
    expect((await amount(tickets!)) + (await amount(fee!))).toBe(await amount(total))

    await finish.click()
    await expect(page).toHaveURL('/onay')
    await expect(page.getByRole('article', { name: 'Demo bilet' })).toBeVisible()
  })

  test('summary and confirmation fit the width', async ({ page }) => {
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
    await page.goto('/mekan')
    await page.getByRole('button', { name: '3 kişi', exact: true }).click()
    await page.getByRole('button', { name: 'Bana öner' }).click()
    await suggestion(page, 'En iyi görüş').click()
    await proceed(page)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Her şey tamam mı?')
    expect(await overflow()).toBe(0)
    const preview = (await page.getByRole('img', { name: /sahne görünümü/ }).boundingBox())!
    expect(preview.width).toBe(358)
    // One row: the mark, and the button on one line.
    const change = (await page.getByRole('link', { name: 'Yeri değiştir' }).boundingBox())!
    const mark = (await page.getByText('Sightline', { exact: true }).boundingBox())!
    expect(change.height).toBeLessThan(60)
    expect(mark.y + mark.height).toBeGreaterThan(change.y)

    await page.getByRole('button', { name: 'Demoyu tamamla' }).click()
    const ticket = page.getByRole('article', { name: 'Demo bilet' })
    await expect(ticket).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Baştan başla' })).toBeVisible()
    expect(await overflow()).toBe(0)
  })

  for (const [width, height] of [
    [390, 675],
    [375, 600],
  ] as const) {
    for (const [name, size, place] of PLACES) {
      test(`the summary fits ${width}×${height}, ${name}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await openSummary(page, size, place)
        for (const part of ['.view', 'h2', '.night', '.price', '.complete', '.note']) {
          await expect(page.locator(`.choice ${part}`)).toBeInViewport({ ratio: 1 })
        }
        expect(await problems(page)).toEqual({ scroll: [0, 0], cut: [] })
        const box = (selector: string) => boxOf(page.locator(selector))
        expect(await box('.choice .complete')).toMatchObject({ width: width - 32, height: 50 })
      })
    }
  }

  // On a short phone the view gets 10 px of the gap between the place and the event.
  for (const { at, view, gap } of [
    { at: [390, 675], view: [358, 204], gap: 22 },
    { at: [375, 640], view: [343, 169], gap: 22 },
    { at: [375, 639], view: [343, 178], gap: 12 },
    { at: [375, 600], view: [343, 139], gap: 12 },
  ] as const) {
    test(`the view of the summary is ${view.join('×')} at ${at.join('×')}`, async ({ page }) => {
      await page.setViewportSize({ width: at[0], height: at[1] })
      await openSummary(page, 2, { seat: 'C8-11' })
      const { width, height } = await boxOf(page.locator('.choice .view'))
      expect([width, Math.round(height)]).toEqual(view)
      // Three groups: the place, the event, and the price under its line.
      const [place, night, price] = [
        await boxOf(page.locator('.choice .card > :first-child')),
        await boxOf(page.locator('.choice .night')),
        await boxOf(page.locator('.choice .price')),
      ]
      expect(Math.round(night.y - place.y - place.height)).toBe(gap)
      expect(price.y).toBeGreaterThan(night.y + night.height)
    })
  }

  test('the summary has the size of the group under the place, and one line for the date', async ({
    page,
  }) => {
    const summary = page.getByRole('article')
    const together = summary.locator('h2 + .together')
    await openSummary(page, 5, { seat: 'I12-5' })
    await expect(together).toHaveText('5 kişi, yan yana')
    await openSummary(page, 1, { seat: 'C8-11' })
    await expect(together).toHaveText('1 kişi')
    await expect(summary).toContainText('12 Haziran 2027, Cumartesi · Sahnede 21.15')
    await expect(summary.getByRole('list')).toHaveCount(0)
    // The title of the standing area has the number already.
    await openSummary(page, 4, { x: 0, y: 5 })
    await expect(summary.locator('h2')).toHaveText('Ayakta alan, 4 kişi')
    await expect(together).toHaveCount(0)
  })

  test('the summary says something about the view only when it is restricted', async ({ page }) => {
    const summary = page.getByRole('article')
    await openSummary(page, 2, { seat: 'C8-11' })
    await expect(summary).not.toContainText(/görüş|mesafe|karşıdan|Ekran/)
    await expect(summary.locator('.bars')).toHaveCount(0)

    await openSummary(page, 2, { seat: 'L1-8' })
    const warning = summary.locator('.warning')
    await expect(warning).toHaveText(/^Kısıtlı görüş\s*· Ekran sahneyi kapatıyor$/)
    await expect(warning.locator('.bars i.on')).toHaveCount(1)
    expect((await boxOf(warning)).height).toBe(20)
    // From the side the whole stage can be open and still be restricted: the reason is the screens.
    await openSummary(page, 2, { seat: 'L1-10' })
    await expect(warning).toHaveText(/· Sağ ekran görünmüyor$/)
  })

  test('a group of 8 has its range of seats on the summary and on the ticket', async ({ page }) => {
    await page.goto('/mekan')
    await answerSize(page, 8)
    await page.getByRole('button', { name: 'Bana öner' }).click()
    await suggestion(page, 'En iyi görüş').click()
    await proceed(page)

    await expect(page).toHaveURL('/ozet')
    await expect(page.getByRole('article').getByRole('heading')).toHaveText(
      'I Blok, sıra 12, koltuk 5–12',
    )

    await page.getByRole('button', { name: 'Demoyu tamamla' }).click()
    await expect(page).toHaveURL('/onay')
    const ticket = page.getByRole('article', { name: 'Demo bilet' })
    await expect(ticket.locator('dd')).toHaveText(['I Blok', '12', '5–12'])
    await expect(ticket).toContainText('8 kişi')
    await expect(ticket).toContainText('Demo bilet, girişte geçerli değildir')
  })
})
