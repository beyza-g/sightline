// Visual regression of the 2D renderers (ADR-18). The baselines are made in the CI image by
// .github/workflows/baselines.yml, so a run on another system differs from them.
import { expect, test, type Page } from '@playwright/test'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

import { CAMERAS, type Camera } from './cameras'

/** How different one pixel may be, and which share of the pixels may be that different. */
const LIMITS_2D = { threshold: 0.05, maxDiffPixelRatio: 0.001 }

async function open(page: Page) {
  await page.goto('/e2e/visual/index.html')
  await page.waitForFunction(() => !!window.renderCamera)
}

async function render(page: Page, camera: Camera) {
  const url = await page.evaluate((c) => window.renderCamera(c), camera)
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
}

for (const camera of CAMERAS) {
  test(camera.name, { tag: '@2d' }, async ({ page }) => {
    await open(page)
    expect(await render(page, camera)).toMatchSnapshot(['2d', `${camera.name}.png`], LIMITS_2D)
  })
}

// The limits must catch a small change on a night scene. Both images are drawn here, so this
// needs no baseline and holds on any system.
for (const camera of CAMERAS.filter((c) => c.name.startsWith('map-overview'))) {
  test(`${camera.name}: a 16-level lift of the terraces is over the limits`, async ({ page }) => {
    await open(page)
    const before = PNG.sync.read(await render(page, camera))
    await page.evaluate(() => window.liftTerraces(16))
    const after = PNG.sync.read(await render(page, camera))

    const { width, height } = before
    const different = pixelmatch(before.data, after.data, undefined, width, height, LIMITS_2D)
    test.info().annotations.push({ type: 'diff', description: `${different} pixels` })
    console.log(camera.name, different / (width * height))
    expect(different / (width * height)).toBeGreaterThan(LIMITS_2D.maxDiffPixelRatio)
  })
}
