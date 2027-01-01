import { expect, test } from '@playwright/test'

const RIBBON = 'Biletix ile bağlantılı değildir'

for (const [path, heading] of [
  ['/', 'NOVA ECHO'],
  ['/mekan', 'Mekân'],
] as const) {
  test(`${path} opens directly and on reload, with the ribbon`, async ({ page }) => {
    await page.goto(path)
    // The route's code is loaded lazily. A reload while it is on its way aborts the import.
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
    await expect(page.getByText(RIBBON)).toBeVisible()
  })
}

for (const path of ['/ozet', '/onay']) {
  test(`${path} without a selection goes to /mekan`, async ({ page }) => {
    await page.goto(path)
    await expect(page).toHaveURL('/mekan')
    await expect(page.getByText(RIBBON)).toBeVisible()
  })
}

// The breakpoints follow the container, not the window (ADR-4), so the container is resized.
test('the layout switches at 1180 and 760', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const app = page.locator('.app')
  const ribbon = page.getByText(RIBBON)
  for (const [width, layout, size] of [
    [1181, 'wide', '12.5px'],
    [1180, 'narrow', '12.5px'],
    [761, 'narrow', '12.5px'],
    [760, 'mobile', '10.6px'],
  ] as const) {
    await app.evaluate((element, w) => (element.style.width = `${w}px`), width)
    await expect(app).toHaveAttribute('data-layout', layout)
    await expect(ribbon).toHaveCSS('font-size', size)
  }
})

test('Archivo comes from our own server', async ({ page, baseURL }) => {
  const elsewhere: string[] = []
  page.on('request', (request) => {
    if (!request.url().startsWith(baseURL!)) elsewhere.push(request.url())
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(await page.evaluate(() => document.fonts.check('800 40px Archivo'))).toBe(true)
  expect(elsewhere).toEqual([])
})

test('the site can be crawled, and keeps its title in the running app', async ({
  page,
  request,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page).toHaveTitle(/see the stage before you buy the seat \(concept\)$/)
  // The text for readers without JavaScript is not on the screen.
  await expect(page.locator('body')).not.toContainText('independent concept for choosing', {
    useInnerText: true,
  })

  const robots = await request.get('/robots.txt')
  expect(await robots.text()).toMatch(/^Allow: \/$/m)
  // A file of its own, not the app's page that every unknown address gets.
  const sitemap = await request.get('/sitemap.xml')
  expect(await sitemap.text()).toMatch(/^<\?xml/)
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('the page says what the project is', async ({ page }) => {
    await page.goto('/')
    // Not getByText, which skips everything inside noscript.
    const text = page.locator('.no-script')
    await expect(text).toBeVisible()
    await expect(text).toContainText('independent concept for choosing', { useInnerText: true })
    await expect(text).toContainText('there are no ticket sales', { useInnerText: true })
  })
})

test('the ribbon has one text: on one line at 390 px, and nothing cut at 320', async ({ page }) => {
  await page.goto('/')
  const ribbon = page.locator('.ribbon')
  const text = 'Bağımsız konsept · Biletix ile bağlantılı değildir · Demo veriler'
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(ribbon).toHaveText(text, { useInnerText: true })
    expect(await ribbon.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
  }
  await page.setViewportSize({ width: 390, height: 800 })
  const lines = () =>
    ribbon.evaluate((e) => {
      const range = document.createRange()
      range.selectNodeContents(e)
      return range.getClientRects().length
    })
  expect(await lines()).toBe(1)
  expect((await ribbon.boundingBox())!.height).toBe(32)
})
