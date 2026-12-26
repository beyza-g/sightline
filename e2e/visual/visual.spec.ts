// Visual regression of the 2D renderers (ADR-18). The baselines are made in the CI image by
// .github/workflows/baselines.yml, so a run on another system differs from them.
import { expect, test } from '@playwright/test'

import { CAMERAS } from './cameras'

for (const camera of CAMERAS) {
  test(camera.name, { tag: '@2d' }, async ({ page }) => {
    await page.goto('/e2e/visual/index.html')
    await page.waitForFunction(() => !!window.renderCamera)
    const url = await page.evaluate((c) => window.renderCamera(c), camera)

    expect(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')).toMatchSnapshot(
      ['2d', `${camera.name}.png`],
      { threshold: 0.1, maxDiffPixelRatio: 0.001 },
    )
  })
}
