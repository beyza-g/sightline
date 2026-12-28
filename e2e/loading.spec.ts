// The loading state of the canvases, docs/plan.md, session 8 (spec §9, gap 5), and the code of a
// page that does not load.
import { expect, test } from '@playwright/test'

import { answerSize, panel, proceedButton, title } from './helpers'

const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }

for (const [name, viewport] of Object.entries(SIZES)) {
  test.describe(name, () => {
    test.use({ viewport })

    test('the map and the preview say that they are loading', async ({ page }) => {
      let release = () => {}
      const held = new Promise<void>((resolve) => (release = resolve))
      await page.route(
        /\/assets\/(crowd|stage|sound-desk|night-hills).*\.(webp|jpg)$/,
        async (route) => {
          await held
          await route.continue()
        },
      )
      const note = page.getByText('Yükleniyor…')
      await page.goto('/mekan', { waitUntil: 'domcontentloaded' })
      await page.getByRole('button', { name: '3 kişi', exact: true }).click()
      await expect(note).toBeVisible()

      await page.getByRole('button', { name: 'Bana öner' }).click()
      await page.getByRole('button', { name: /^En iyi görüş/ }).click()
      const panel = page.getByRole('region', { name: 'Seçili yer' })
      await expect(panel.getByText('Yükleniyor…')).toBeVisible()

      release()
      await expect(note).toHaveCount(0)
    })
  })
}

test.describe('a phone with a page from before a new version', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true })

  test('"Devam et" still opens the summary, with the same place', async ({ page }) => {
    // The first page has its files in /old, where the one of the summary is gone. For that one the
    // server sends index.html, as the host does. Safari keeps such a failure for a file name.
    await page.route('**/mekan', async (route) => {
      const response = await route.fetch()
      const html = await response.text()
      await route.fulfill({ response, body: html.replaceAll('"/assets/', '"/old/assets/') })
    })
    await page.route('**/old/assets/*', async (route) => {
      const url = route.request().url()
      if (url.includes('SummaryView')) return route.continue()
      await route.fulfill({ response: await route.fetch({ url: url.replace('/old', '') }) })
    })
    await page.goto('/mekan')
    await answerSize(page, 2)
    await page.getByRole('button', { name: 'Bana öner' }).tap()
    await page.getByRole('button', { name: /^En iyi görüş/ }).tap()
    await expect(panel(page)).toBeVisible()
    const place = await title(page).textContent()

    await proceedButton(page).tap()

    await expect(page).toHaveURL('/ozet')
    await expect(page.getByRole('article')).toContainText(place!)
  })
})
