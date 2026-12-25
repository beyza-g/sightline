// Visual parity with design/engine.js (ADR-3).
import { mkdirSync, writeFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

import { CAMERAS } from './cameras'
import type { Box } from './harness'

const THRESHOLD = 0.1
const MAX_DIFFERENT = 0.0005

const decode = (dataUrl: string) =>
  PNG.sync.read(Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'))

/** Blanks a box, and 2 px around it for its line. */
function mask(png: PNG, { x, y, width, height }: Box) {
  const [x1, y1] = [Math.min(png.width, x + width + 2), Math.min(png.height, y + height + 2)]
  for (let py = Math.max(0, Math.floor(y - 2)); py < y1; py++) {
    for (let px = Math.max(0, Math.floor(x - 2)); px < x1; px++) {
      png.data.fill(0, (py * png.width + px) * 4, (py * png.width + px + 1) * 4)
    }
  }
}

function saveImages(name: string, images: Record<string, PNG>) {
  mkdirSync('test-results/parity', { recursive: true })
  for (const [suffix, png] of Object.entries(images)) {
    writeFileSync(`test-results/parity/${name}-${suffix}.png`, PNG.sync.write(png))
  }
}

for (const camera of CAMERAS) {
  test(camera.name, async ({ page }) => {
    await page.goto('/e2e/parity/index.html')
    await page.waitForFunction(() => !!window.renderCamera)
    const urls = await page.evaluate((c) => window.renderCamera(c), camera)

    const oracle = decode(urls.oracle)
    const port = decode(urls.port)
    const { width, height } = oracle
    expect([port.width, port.height]).toEqual([width, height])

    // Intended difference (ADR-10). On the overview it is these eight labels, and nothing else.
    const isOverview = camera.name.startsWith('map-overview')
    expect(urls.larger.map((label) => label.id).join('')).toBe(isOverview ? 'ACDEFKLR' : '')
    for (const label of urls.larger) [oracle, port].forEach((png) => mask(png, label))

    const diff = new PNG({ width, height })
    const different = pixelmatch(oracle.data, port.data, diff.data, width, height, {
      threshold: THRESHOLD,
    })
    const share = different / (width * height)
    test.info().annotations.push({ type: 'diff', description: `${(share * 100).toFixed(3)} %` })
    console.log(`${camera.name}: ${(share * 100).toFixed(3)} % differs`)

    // eslint-disable-next-line playwright/no-conditional-in-test
    if (share > MAX_DIFFERENT) saveImages(camera.name, { oracle, port, diff })
    expect(share).toBeLessThanOrEqual(MAX_DIFFERENT)
  })
}
