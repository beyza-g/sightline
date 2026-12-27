// Summary and confirmation, docs/plan.md, session 7.
import { expect, test, type Page } from '@playwright/test'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

// Points on the page at 1440×900, as in venue.spec.ts.
const SECTION_D = { x: 899, y: 607 }
const SEAT_D7_4 = { x: 581, y: 559 }
/** The part of the map that the seat panel does not cover. */
const MAP = { x: 0, y: 150, width: 580, height: 600 }

/** How many pixels differ between two screenshots of one size. */
function differing(a: Buffer, b: Buffer) {
  const [one, two] = [PNG.sync.read(a), PNG.sync.read(b)]
  return pixelmatch(one.data, two.data, undefined, one.width, one.height, { threshold: 0.1 })
}

const panel = (page: Page) => page.getByRole('region', { name: 'Seçili yer' })
const crumbs = (page: Page) => page.getByRole('navigation', { name: 'Konum' })
/** The camera glides for up to 850 ms. */
const glide = (page: Page) => page.waitForTimeout(1000) // eslint-disable-line playwright/no-wait-for-timeout

/** From the event page to three seats on D7. */
async function selectD7(page: Page) {
  await page.goto('/')
  await page.getByRole('link', { name: 'Yerini seç' }).first().click()
  await page.getByRole('button', { name: '3 kişi', exact: true }).click()
  await page.waitForLoadState('networkidle') // eslint-disable-line playwright/no-networkidle
  await page.mouse.click(SECTION_D.x, SECTION_D.y)
  await expect(crumbs(page)).toContainText('D Blok')
  await glide(page)
  await page.mouse.click(SEAT_D7_4.x, SEAT_D7_4.y)
  await expect(panel(page).getByRole('heading')).toHaveText('D Blok, sıra 7, koltuk 3–5')
}

const proceed = (page: Page) =>
  panel(page).getByRole('button', { name: 'Bu 3 yerle devam et' }).click()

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
    await expect(ticket).toContainText('D Blok, sıra 7')
    await expect(ticket).toContainText('3–5')
    await expect(ticket).toContainText('Demo bilet, girişte geçerli değildir')
    await expect(page.getByText('ödeme alınmadı')).toBeVisible()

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
    await expect(crumbs(page)).toContainText('D Blok')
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

  test('summary and confirmation fit the width', async ({ page }) => {
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
    await page.goto('/mekan')
    await page.getByRole('button', { name: '3 kişi', exact: true }).click()
    await page.getByRole('button', { name: 'Bana öner' }).click()
    await page.getByRole('button', { name: /^En iyi görüş/ }).click()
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
})
