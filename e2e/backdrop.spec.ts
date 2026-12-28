// The 3D seat view (docs/plan-v2.md §2, B1): when its code is loaded, and the return to 2D.
import { expect, test, type Page } from '@playwright/test'

import { DESKTOP, openSection, openVenue, panel, pickSeat } from './helpers'

const CHUNK = /\/assets\/renderer3d-.*\.js$/

test.use({ viewport: DESKTOP })
test.skip(({ browserName }) => browserName !== 'chromium', 'software WebGL differs by browser')

/** Test machines draw in software, which the app refuses. This one says that it has a card. */
async function pretendHardware(page: Page) {
  await page.addInitScript(() => {
    const { getParameter } = WebGL2RenderingContext.prototype
    WebGL2RenderingContext.prototype.getParameter = function (name) {
      return name === 0x9246 ? 'Test GPU' : (getParameter.call(this, name) as unknown)
    }
  })
}

/** The addresses of the 3D chunk that were asked for. */
function chunkRequests(page: Page) {
  const urls: string[] = []
  page.on('request', (request) => {
    if (CHUNK.test(request.url())) urls.push(request.url())
  })
  return urls
}

const open3d = async (page: Page) => {
  await page.goto('/mekan?render=3d')
  await page.getByRole('button', { name: '3 kişi', exact: true }).click()
}
const deepCanvas = (page: Page) => panel(page).locator('.behind canvas')
const flatCanvas = (page: Page) => panel(page).getByRole('img', { name: /sahne görünümü/ })
/** The 2D canvas has a picture of its own, and not only lines. */
const isOpaque = (page: Page) =>
  flatCanvas(page).evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(8, 8, 1, 1)
    return data[3] === 255
  })
async function select(page: Page) {
  await openSection(page, 'D')
  await pickSeat(page)
  await expect(panel(page)).toBeVisible()
}

test('2D is the default and never asks for the 3D code', async ({ page }) => {
  await pretendHardware(page)
  const requests = chunkRequests(page)
  await openVenue(page)
  await select(page)
  await expect.poll(() => isOpaque(page)).toBe(true)
  await expect(deepCanvas(page)).toHaveCount(0)
  expect(requests).toEqual([])
})

test('the 3D code loads without a selection, after the venue works', async ({ page }) => {
  await pretendHardware(page)
  const requests = chunkRequests(page)
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(/\/assets\/crowd-heads.*\.webp$/, async (route) => {
    await held
    await route.continue()
  })
  const loaded = page.waitForRequest(CHUNK)
  await page.goto('/mekan?render=3d', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '3 kişi', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(requests).toEqual([])
  release()
  await loaded

  await select(page)
  await expect(deepCanvas(page)).toBeVisible()
  await expect.poll(() => isOpaque(page)).toBe(false)
  await expect(panel(page).locator('.behind')).toHaveAttribute('aria-hidden', 'true')
})

test('a lost context gives the view back to 2D', async ({ page }) => {
  await pretendHardware(page)
  await open3d(page)
  await select(page)
  await expect.poll(() => isOpaque(page)).toBe(false)
  await deepCanvas(page).evaluate((canvas: HTMLCanvasElement) =>
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext(),
  )
  await expect(deepCanvas(page)).toHaveCount(0)
  await expect.poll(() => isOpaque(page)).toBe(true)
})

test('the view stays in 2D when the 3D code does not load', async ({ page }) => {
  await pretendHardware(page)
  await page.route(CHUNK, (route) => route.abort())
  const failed = page.waitForEvent('requestfailed', (request) => CHUNK.test(request.url()))
  await open3d(page)
  await failed
  await select(page)
  await expect.poll(() => isOpaque(page)).toBe(true)
  await expect(deepCanvas(page)).toHaveCount(0)
})

for (const [name, prepare] of [
  [
    'without WebGL2',
    (page: Page) =>
      page.addInitScript(() => {
        const { getContext } = HTMLCanvasElement.prototype
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string) {
          return type === 'webgl2' ? null : getContext.call(this, type)
        } as typeof getContext
      }),
  ],
  ['with reduced motion', (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' })],
  ['on a phone', (page: Page) => page.setViewportSize({ width: 390, height: 844 })],
] as const) {
  test(`${name} the 3D code is not asked for`, async ({ page }) => {
    if (name !== 'without WebGL2') await pretendHardware(page)
    await prepare(page)
    const requests = chunkRequests(page)
    await open3d(page)
    await page.waitForLoadState('networkidle') // eslint-disable-line playwright/no-networkidle
    // The code would be asked for when the browser is idle, at the latest after 3 s.
    await page.waitForTimeout(3500) // eslint-disable-line playwright/no-wait-for-timeout
    expect(requests).toEqual([])
  })
}
