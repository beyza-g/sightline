// Writes public/og-image.png (1200×630), the picture of a shared link: the view from a seat, with the
// mark, the line of the page title and "Independent concept" over it. Run it with `npm run og:image`,
// which builds first. Needs `npx playwright install chromium` once.
// Another size and file: node scripts/og-image.mjs 1280x640 social-preview.png
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const [size = '1200x630', out = fileURLToPath(new URL('../public/og-image.png', import.meta.url))] =
  process.argv.slice(2)
const [width, height] = size.split('x').map(Number)

/** Two people in C Blok, as the tab keeps them (keepFlow.ts). */
const KEPT = {
  size: 2,
  asked: true,
  sectionId: 'C',
  lines: false,
  sheet: 'half',
  place: { seat: 'C8-11' },
}
/** The part of the height that the text needs. The stage stays above it. */
const TEXT = 0.36

const server = await preview({ preview: { port: 4174 } })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  await page.addInitScript(
    (kept) => sessionStorage.setItem('sightline-flow', JSON.stringify(kept)),
    KEPT,
  )
  // The last screen has the view as wide as the window, and keeps the stage above its text.
  await page.goto(new URL('/onay', server.resolvedUrls.local[0]).href)
  await page.locator('.scene canvas').waitFor()

  await page.evaluate((text) => {
    const style = document.createElement('style')
    style.textContent = `
      .scene { position: fixed !important; inset: 0; z-index: 1000; }
      .scene .view { height: 100% !important; }
      .scene .front { position: absolute !important; inset: ${(1 - text) * 100}% 0 0; margin: 0 !important; visibility: hidden; }
      .scene .shade { height: 62% !important; }
      .share { position: fixed; inset: auto 0 0; z-index: 1001; padding: 0 56px 48px; color: var(--white); font-family: var(--font); }
      .share .name { display: flex; align-items: center; gap: 14px; font-size: 38px; font-weight: 750; line-height: 1; }
      .share .line { margin: 20px 0 16px; font-size: 54px; font-weight: 800; line-height: 1.05; letter-spacing: -0.02em; white-space: nowrap; }
      .share .note { font-size: 28px; font-weight: 550; line-height: 1; opacity: 0.85; }`
    document.head.append(style)
    const share = document.createElement('div')
    share.className = 'share'
    // The shapes of SightlineMark.vue.
    share.innerHTML = `
      <div class="name">
        <svg viewBox="0 0 24 24" width="52" height="52">
          <rect x="8.5" y="2.4" width="7" height="2.6" rx="1.3" fill="currentcolor" />
          <path d="M7.64 8.11A8 8 0 0 0 16.36 8.11M4.92 12.3A13 13 0 0 0 19.08 12.3M2.2 16.5A18 18 0 0 0 16.96 18.7"
            fill="none" stroke="currentcolor" stroke-width="2.5" stroke-linecap="round" />
          <circle cx="21.54" cy="16.66" r="2.3" fill="var(--amber)" />
        </svg>
        Sightline
      </div>
      <div class="line">See the stage before you buy the seat</div>
      <div class="note">Independent concept</div>`
    document.body.append(share)
    return document.fonts.ready
  }, TEXT)
  await page.waitForLoadState('networkidle')
  // The view is drawn again at its new size.
  await page.waitForTimeout(500)
  await page.screenshot({ path: out })
} finally {
  await browser.close()
  await server.close()
}
