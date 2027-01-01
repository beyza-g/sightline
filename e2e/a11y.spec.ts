// axe on every route and its states, docs/plan.md, session 8: nothing serious or critical.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

import {
  choose,
  enterSection,
  menu,
  openVenue,
  PHONE_B,
  proceedButton,
  SECTIONS,
  showDetails,
  suggestion,
} from './helpers'

const SIZES = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }

async function check(page: Page, state: string) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  const found = violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
  expect.soft(found, state).toEqual([])
}

/** Past the slide-ins and the camera moves, so that colours are the final ones. */
const settle = (page: Page) => page.waitForTimeout(900) // eslint-disable-line playwright/no-wait-for-timeout

test('an open list of the top bar on a phone', async ({ page }) => {
  await page.setViewportSize(SIZES.mobile)
  await openVenue(page)
  await menu(page, 'Blok').click()
  await expect(page.getByRole('listbox')).toBeVisible()
  await check(page, 'Blok')
  await page.getByRole('option', { name: /^H Blok/ }).click()
  await menu(page, 'Koltuk').click()
  await settle(page)
  await check(page, 'Koltuk')
})

for (const [name, viewport] of Object.entries(SIZES)) {
  test.describe(name, () => {
    test.use({ viewport })
    const b = viewport.width < 760 ? PHONE_B[390] : SECTIONS.B

    for (const motion of ['no-preference', 'reduce'] as const) {
      test(`event page, motion: ${motion}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: motion })
        await page.goto('/')
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('NOVA ECHO')
        await settle(page)
        await check(page, 'top')
        for (const part of [0.25, 0.5, 0.75, 1]) {
          await page.evaluate(
            (p) => window.scrollTo(0, p * (document.body.scrollHeight - window.innerHeight)),
            part,
          )
          await settle(page)
          await check(page, `scrolled ${part}`)
        }
      })
    }

    test('a selected seat on the overview, and with another section open', async ({ page }) => {
      await openVenue(page)
      await choose(page, 'Blok', 'D Blok')
      await page.keyboard.press('Escape')
      await settle(page)
      await check(page, 'overview')
      await enterSection(page, 'C')
      await expect(page.locator('.seat-bar, .seat-card')).toBeVisible()
      await check(page, 'another section')
    })

    test('venue, summary and confirmation', async ({ page }) => {
      await page.goto('/mekan')
      await expect(page.getByRole('dialog')).toBeVisible()
      await check(page, 'size dialog')

      await page.getByRole('button', { name: '3 kişi', exact: true }).click()
      await settle(page)
      await check(page, 'overview')

      await page.mouse.click(b.x, b.y)
      await expect(page.getByTestId('toast')).toContainText('tükendi')
      await settle(page)
      await check(page, 'sold-out section with a toast')

      await choose(page, 'Blok', 'D Blok')
      await settle(page)
      await check(page, 'open section')

      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Bana öner' }).click()
      await settle(page)
      await check(page, 'suggestions')

      await suggestion(page, 'En iyi görüş').click()
      await settle(page)
      await check(page, 'selected place')
      await showDetails(page)
      await page.getByRole('button', { name: 'Detaylar' }).click()
      await settle(page)
      await check(page, 'seat panel')

      await page.getByRole('button', { name: 'Karşılaştır' }).click()
      // Its fade takes longer than settle() on a busy machine.
      const compare = page.getByRole('dialog', { name: 'Karşılaştırma' })
      await expect(compare).toHaveCSS('opacity', '1')
      const columns = compare.locator(viewport.width < 760 ? '.card' : '.column')
      await expect(columns).toHaveCount(3)
      for (const column of await columns.all()) await expect(column).toHaveCSS('opacity', '1')
      await check(page, 'compare')

      await page.keyboard.press('Escape')
      await proceedButton(page).click()
      await expect(page).toHaveURL('/ozet')
      await settle(page)
      await check(page, '/ozet')

      await page.getByRole('button', { name: 'Demoyu tamamla' }).click()
      await expect(page).toHaveURL('/onay')
      await page.waitForTimeout(1200) // eslint-disable-line playwright/no-wait-for-timeout
      await check(page, '/onay')
    })
  })
}
