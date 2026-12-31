// Summary and confirmation, docs/plan.md, session 7.
import { expect, test, type Locator, type Page } from '@playwright/test'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

import {
  answerSize,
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
    await expect(summary.getByRole('list', { name: 'Gecenin saatleri' })).toHaveText(
      /19\.00.*20\.00.*21\.15.*~23\.00/,
    )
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

  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
  ] as const) {
    test(`the button of the summary is on the first screen at ${width}×${height}`, async ({
      page,
    }) => {
      await selectD7(page)
      await proceed(page)
      await page.setViewportSize({ width, height })
      await expect(page.getByRole('button', { name: 'Demoyu tamamla' })).toBeInViewport({
        ratio: 1,
      })
      // The view is on top, over the full width of the ticket, and the place is below it.
      const ticket = (await page.getByRole('article').boundingBox())!
      const view = (await page.getByRole('img', { name: /sahne görünümü/ }).boundingBox())!
      const place = (await page.getByRole('article').getByRole('heading').boundingBox())!
      expect(view.width).toBe(ticket.width)
      expect(view.height).toBeGreaterThanOrEqual(180)
      expect(place.y).toBeGreaterThanOrEqual(view.y + view.height)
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

        const box = async (selector: string) => (await page.locator(selector).boundingBox())!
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
    const total = page.locator('.bar .total')
    await expect(finish).toBeInViewport({ ratio: 1 })
    await expect(total).toBeInViewport({ ratio: 1 })
    const view = (await page.getByRole('img', { name: /sahne görünümü/ }).boundingBox())!
    expect(view.height).toBeGreaterThanOrEqual(240)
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

  test('a group of 8 has large seat numbers on the summary, and a range on the ticket', async ({
    page,
  }) => {
    await page.goto('/mekan')
    await answerSize(page, 8)
    await page.getByRole('button', { name: 'Bana öner' }).click()
    await suggestion(page, 'En iyi görüş').click()
    await proceed(page)

    await expect(page).toHaveURL('/ozet')
    const numbers = page.getByRole('article').locator('.numbers')
    await expect(numbers).toHaveText(/^\d+–\d+$/)
    const { size, text, box } = await numbers.evaluate((element) => ({
      size: parseFloat(getComputedStyle(element).fontSize),
      text: element.scrollWidth,
      box: element.clientWidth,
    }))
    expect(size).toBeGreaterThanOrEqual(60)
    expect(text).toBeLessThanOrEqual(box)

    await page.getByRole('button', { name: 'Demoyu tamamla' }).click()
    await expect(page).toHaveURL('/onay')
    const ticket = page.getByRole('article', { name: 'Demo bilet' })
    await expect(ticket.locator('dd')).toHaveText(['I Blok', '12', '5–12'])
    await expect(ticket).toContainText('8 kişi')
    await expect(ticket).toContainText('Demo bilet, girişte geçerli değildir')
  })
})
