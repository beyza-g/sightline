// Writes public/og-image.png (1200×630), the picture of a shared link: the seat panel with a place in
// D Blok and its view preview, with the name and the tagline over it. Run it with `npm run og:image`,
// which builds first. Needs `npx playwright install chromium` once.
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const OUT = fileURLToPath(new URL('../public/og-image.png', import.meta.url))

const server = await preview({ preview: { port: 4174 } })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    reducedMotion: 'reduce',
  })
  await page.goto(new URL('/mekan', server.resolvedUrls.local[0]).href)
  await page.getByRole('button', { name: '2 kişi', exact: true }).click()
  await page.waitForLoadState('networkidle')

  // By keyboard, so that no pixel positions are needed: the section, then the seat that gets focus.
  await page.locator('[data-section="D"]').press('Enter')
  await page.locator(':focus:not([data-section])').waitFor()
  await page.keyboard.press('Enter')
  await page.getByTestId('selected-place').getByText('D Blok').waitFor({ state: 'attached' })
  await page.mouse.move(0, 0)
  await page.evaluate(() => document.activeElement?.blur())
  // The camera glides and the panel slides in.
  await page.waitForTimeout(1500)

  await page.evaluate(async () => {
    const overlay = document.createElement('div')
    overlay.style.cssText =
      'position:fixed;left:0;bottom:0;width:504px;box-sizing:border-box;z-index:1000;padding:120px 36px 40px;color:#fff;' +
      'font-family:var(--font);background:linear-gradient(transparent,rgba(3,7,22,.92) 55%)'
    overlay.innerHTML =
      '<div style="font-size:72px;font-weight:800;line-height:1">Sightline</div>' +
      '<div style="font-size:32px;font-weight:550;margin-top:12px">See your seat before you buy</div>'
    document.body.append(overlay)
    await document.fonts.ready
  })
  await page.screenshot({ path: OUT })
} finally {
  await browser.close()
  await server.close()
}
