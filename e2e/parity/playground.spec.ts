// /dev/view must leave no animation frame running.
import { expect, test, type Page } from '@playwright/test'

/** Counts the frames requested by our own code during half a second. */
const framesRequested = (page: Page) =>
  page.evaluate(async () => {
    const original = window.requestAnimationFrame
    let count = 0
    window.requestAnimationFrame = (callback) => {
      if (/SeatView/.test(new Error().stack ?? '')) count++
      return original(callback)
    }
    await new Promise((done) => setTimeout(done, 500))
    window.requestAnimationFrame = original
    return count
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
  await page.evaluate(() => {
    history.pushState({}, '', '/')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page.locator('figure')).toHaveCount(0)
  expect(await framesRequested(page)).toBe(0)
  expect(errors).toEqual([])
})
