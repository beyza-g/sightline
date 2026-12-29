// A file of the app that does not load, as in a page from before a new version (missingCode.ts).
import { expect, test, type Page } from '@playwright/test'

import { answerSize, panel, proceedButton, title } from './helpers'

test.use({ viewport: { width: 390, height: 664 }, hasTouch: true })

/**
 * The next page has its files in /old, where one is gone. For that one the server sends index.html.
 * Safari keeps such a failure for a file name, so another page load gets the real names.
 */
async function openOldPage(page: Page, path: string, gone: string) {
  await page.route(
    (url) => url.pathname === path,
    async (route) => {
      const response = await route.fetch()
      const html = await response.text()
      await route.fulfill({ response, body: html.replaceAll('"/assets/', '"/old/assets/') })
    },
    { times: 1 },
  )
  await page.route('**/old/assets/*', async (route) => {
    const url = route.request().url()
    if (url.includes(gone)) return route.continue()
    await route.fulfill({ response: await route.fetch({ url: url.replace('/old', '') }) })
  })
  await page.goto(path)
}

/** The paths of the page loads from now on. */
function pageLoads(page: Page) {
  const loads: string[] = []
  page.on('request', (request) => {
    if (request.isNavigationRequest()) loads.push(new URL(request.url()).pathname)
  })
  return loads
}

async function pickBest(page: Page) {
  await answerSize(page, 2)
  await page.getByRole('button', { name: 'Bana öner' }).tap()
  await page.getByRole('button', { name: /^En iyi görüş/ }).tap()
  await expect(panel(page)).toBeVisible()
}
const enter = (page: Page) => page.getByRole('link', { name: 'Yerini seç' }).first().tap()
const toPreview = (page: Page) =>
  page.getByRole('heading', { name: 'Almadan önce' }).scrollIntoViewIfNeeded()
const preview = (page: Page) => page.getByRole('img', { name: /^Kaydırdıkça/ })
const message = (page: Page) => page.getByText('Sayfanın bir parçası yüklenemedi.')
const retry = (page: Page) => page.getByRole('button', { name: 'Tekrar dene' })

test.describe('a page from before a new version', () => {
  // The venue brings Compare and the suggestions with it, and each screen the engine and GSAP.
  for (const gone of ['VenueView', 'useEngine', 'flow-']) {
    test(`the venue opens without ${gone}`, async ({ page }) => {
      await openOldPage(page, '/', gone)
      const loads = pageLoads(page)
      await enter(page)
      await expect(page).toHaveURL('/mekan')
      await pickBest(page)
      expect(loads).toEqual(['/mekan'])
      await expect(message(page)).toBeHidden()
    })
  }

  test('the event page opens without its file', async ({ page }) => {
    await openOldPage(page, '/mekan', 'EventView')
    await answerSize(page, 2)
    await page.getByRole('link', { name: /etkinliğe dön/ }).tap()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('link', { name: 'Yerini seç' }).first()).toBeVisible()
  })

  test('"Devam et" opens the summary, with the same place', async ({ page }) => {
    await openOldPage(page, '/mekan', 'SummaryView')
    await pickBest(page)
    const place = await title(page).textContent()
    await proceedButton(page).tap()
    await expect(page).toHaveURL('/ozet')
    await expect(page.getByRole('article')).toContainText(place!)

    await page.goBack()
    await expect(title(page)).toHaveText(place!)
  })

  test('the confirmation opens without its file', async ({ page }) => {
    await openOldPage(page, '/mekan', 'ConfirmationView')
    await pickBest(page)
    await proceedButton(page).tap()
    await page.getByRole('button', { name: 'Demoyu tamamla' }).tap()
    await expect(page).toHaveURL('/onay')
    await expect(page.getByRole('button', { name: 'Baştan başla' })).toBeVisible()
  })

  for (const gone of ['EventView', 'gsap-', 'ScrollTrigger']) {
    test(`the first screen loads again without ${gone}`, async ({ page }) => {
      const loads = pageLoads(page)
      await openOldPage(page, '/', gone)
      await expect.poll(() => loads).toEqual(['/', '/'])
      await expect(page.getByRole('link', { name: 'Yerini seç' }).first()).toBeVisible()
      await toPreview(page)
      await expect(preview(page)).toBeVisible()
      expect(loads).toHaveLength(2)
    })
  }

  test('the preview of the event page loads again', async ({ page }) => {
    const loads = pageLoads(page)
    await openOldPage(page, '/', 'JourneyCanvas')
    await toPreview(page)
    await expect.poll(() => loads).toEqual(['/', '/'])
    await toPreview(page)
    await expect(preview(page)).toBeVisible()
    await expect(message(page)).toBeHidden()
  })
})

test.describe('a file that is still gone after the new page load', () => {
  /** Gone until the returned function is called. */
  async function remove(page: Page, file: string) {
    let isGone = true
    await page.route(`**/assets/${file}*.js`, (route) =>
      isGone
        ? route.fulfill({ status: 404, headers: { 'cache-control': 'no-store' }, body: '' })
        : route.continue(),
    )
    return () => (isGone = false)
  }
  /** Longer than another page load would take. */
  const wait = (page: Page) => page.waitForTimeout(3000) // eslint-disable-line playwright/no-wait-for-timeout

  test('the summary: one page load, then a message whose button opens it', async ({ page }) => {
    const restore = await remove(page, 'SummaryView')
    await page.goto('/mekan')
    await pickBest(page)
    const place = await title(page).textContent()
    const loads = pageLoads(page)
    await proceedButton(page).tap()
    await expect(message(page)).toBeVisible()
    await wait(page)
    expect(loads).toEqual(['/ozet'])

    await retry(page).tap() // still gone: one page load for each tap
    await expect.poll(() => loads).toEqual(['/ozet', '/ozet'])
    await expect(message(page)).toBeVisible()
    await wait(page)
    expect(loads).toHaveLength(2)

    restore()
    await retry(page).tap()
    await expect(page.getByRole('article')).toContainText(place!)
    await expect(message(page)).toBeHidden()
  })

  test('the first screen', async ({ page }) => {
    await remove(page, 'EventView')
    const loads = pageLoads(page)
    await page.goto('/')
    await expect(message(page)).toBeVisible()
    await wait(page)
    expect(loads).toEqual(['/', '/'])
  })

  test('a part of the event page: the rest stays usable', async ({ page }) => {
    await remove(page, 'JourneyCanvas')
    const loads = pageLoads(page)
    await page.goto('/')
    await toPreview(page)
    await expect.poll(() => loads).toEqual(['/', '/'])
    await toPreview(page)
    await expect(message(page)).toBeVisible()
    await expect(page.getByText('Yükleniyor…')).toBeHidden()
    await wait(page)
    expect(loads).toHaveLength(2)

    await enter(page)
    await expect(page).toHaveURL('/mekan')
    await expect(message(page)).toBeHidden()
  })
})

test('leaving while a part is on its way does not bring the visitor back', async ({ page }) => {
  await page.route('**/assets/ScrollTrigger*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.continue().catch(() => {}) // the page is gone
  })
  await page.route('**/mekan', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800))
    await route.continue()
  })
  await page.goto('/')
  await page.evaluate(() => (location.href = '/mekan'))
  await expect(page).toHaveURL('/mekan')
  await expect(page.getByRole('button', { name: '2 kişi', exact: true })).toBeVisible()
})

test('a missing stylesheet also loads the page again', async ({ page }) => {
  await page.goto('/')
  await page.route(
    '**/assets/VenueView*.css',
    (route) => route.fulfill({ status: 404, headers: { 'cache-control': 'no-store' }, body: '' }),
    { times: 1 },
  )
  const loads = pageLoads(page)
  await enter(page)
  await expect.poll(() => loads).toEqual(['/mekan'])
  await answerSize(page, 2)
})

test('the summary loads in the background once a place is selected', async ({ page, context }) => {
  const asked: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  const summary = () => asked.filter((url) => /SummaryView.*\.js$/.test(url))
  await page.goto('/mekan')
  await answerSize(page, 2)
  expect(summary()).toEqual([])

  await page.getByRole('button', { name: 'Bana öner' }).tap()
  await page.getByRole('button', { name: /^En iyi görüş/ }).tap()
  await expect.poll(summary).not.toEqual([])
  await page.waitForLoadState('networkidle') // eslint-disable-line playwright/no-networkidle

  await context.setOffline(true)
  await proceedButton(page).tap()
  await expect(page).toHaveURL('/ozet')
  await expect(page.getByRole('article')).toBeVisible()
})
