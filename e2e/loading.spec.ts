// The loading state of the canvases, docs/plan.md, session 8 (spec §9, gap 5).
import { expect, test } from '@playwright/test'

import { suggestion } from './helpers'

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
      await suggestion(page, 'En iyi görüş').click()
      const panel = page.getByRole('region', { name: 'Seçili yer' })
      await expect(panel.getByText('Yükleniyor…')).toBeVisible()

      release()
      await expect(note).toHaveCount(0)
    })
  })
}
