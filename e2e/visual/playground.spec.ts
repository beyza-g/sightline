// The dev pages, with real input. They must leave no animation frame running.
import { expect, test, type Page } from '@playwright/test'

/** Counts the frames requested by our own code during half a second. */
const framesRequested = (page: Page) =>
  page.evaluate(async () => {
    const original = window.requestAnimationFrame
    let count = 0
    window.requestAnimationFrame = (callback) => {
      if (/SeatView|MapView/.test(new Error().stack ?? '')) count++
      return original(callback)
    }
    await new Promise((done) => setTimeout(done, 500))
    window.requestAnimationFrame = original
    return count
  })

/** Leaves the page through the router, without a reload. */
const leave = (page: Page) =>
  page.evaluate(() => {
    history.pushState({}, '', '/')
    dispatchEvent(new PopStateEvent('popstate'))
  })

test('previews go idle after a move and after unmount', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/dev/view')
  await expect(page.locator('figure')).toHaveCount(4)
  await expect.poll(() => framesRequested(page)).toBe(0)

  await page.locator('figure').first().getByRole('button', { name: 'Sağ →' }).click()
  await expect.poll(() => framesRequested(page)).toBe(0)

  // Leave in the middle of a move.
  await page.locator('figure').first().getByRole('button', { name: '↑ Öne' }).click()
  await leave(page)
  await expect(page.locator('figure')).toHaveCount(0)
  expect(await framesRequested(page)).toBe(0)
  expect(errors).toEqual([])
})

/** Opens /dev/map and waits for the first frame. The free part of the map is 860 px wide. */
async function openMap(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/dev/map')
  await expect(page.getByTestId('camera')).toContainText('px/m')
  await expect.poll(() => framesRequested(page)).toBe(0)
  const read = (id: string) => page.getByTestId(id)
  const scale = async () => Number(/([\d.]+) px\/m/.exec(await read('camera').innerText())![1])
  return { errors, read, scale }
}

// The middle of the free part. Section C is below it on the overview.
const MIDDLE = { x: 430, y: 360 }
const SECTION_C = { x: 430, y: 500 }

test('map: mouse and wheel', async ({ page }) => {
  const { errors, read, scale } = await openMap(page)
  const overview = await scale()

  await page.mouse.click(SECTION_C.x, SECTION_C.y)
  await expect(read('section')).toHaveText('C')
  await expect.poll(() => framesRequested(page)).toBe(0)
  const opened = await scale()
  expect(opened).toBeGreaterThan(overview)

  await page.mouse.move(MIDDLE.x, MIDDLE.y)
  await expect(read('seat')).toContainText('(')
  await expect.poll(() => framesRequested(page)).toBe(0)

  await page.mouse.wheel(0, -100)
  await expect.poll(scale).toBeGreaterThan(opened)

  // A drag that ends over the panel.
  const before = await read('camera').innerText()
  await page.mouse.move(MIDDLE.x, MIDDLE.y)
  await page.mouse.down()
  await page.mouse.move(900, 400, { steps: 5 })
  const overPanel = await read('camera').innerText()
  await page.mouse.move(1000, 400, { steps: 5 })
  await page.mouse.up()
  await expect(read('camera')).not.toHaveText(before)
  await expect(read('camera')).not.toHaveText(overPanel)
  await expect(read('selection')).toHaveText('–')

  await page.keyboard.press('Escape')
  await expect(read('section')).toHaveText('genel')
  await expect.poll(scale).toBeCloseTo(overview)
  await expect.poll(() => framesRequested(page)).toBe(0)

  // Leave in the middle of a glide.
  await page.mouse.click(SECTION_C.x, SECTION_C.y)
  await expect(read('section')).toHaveText('C')
  await leave(page)
  await expect(read('map')).toHaveCount(0)
  expect(await framesRequested(page)).toBe(0)
  expect(errors).toEqual([])
})

test.describe('touch', () => {
  test.use({ hasTouch: true })

  test('map: tap, drag and pinch', async ({ page }) => {
    const { errors, read, scale } = await openMap(page)
    const client = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: [number, number][]) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      })

    await page.touchscreen.tap(SECTION_C.x, SECTION_C.y)
    await expect(read('section')).toHaveText('C')
    await expect.poll(() => framesRequested(page)).toBe(0)
    const opened = await scale()
    const before = await read('camera').innerText()

    await touch('touchStart', [430, 360])
    for (const x of [400, 370, 340]) await touch('touchMove', [x, 360])
    await touch('touchEnd')
    await expect(read('camera')).not.toHaveText(before)
    expect(await scale()).toBe(opened)
    await expect(read('selection')).toHaveText('–')

    // Fingers together: smaller, and at last back to the overview.
    await touch('touchStart', [230, 360], [630, 360])
    await touch('touchMove', [280, 360], [580, 360])
    await expect.poll(scale).toBeLessThan(opened)
    await expect(read('section')).toHaveText('C')
    for (const d of [100, 60, 40, 20]) await touch('touchMove', [430 - d, 360], [430 + d, 360])
    await touch('touchEnd')
    await expect(read('section')).toHaveText('genel')
    await expect.poll(() => framesRequested(page)).toBe(0)
    expect(errors).toEqual([])
  })
})
