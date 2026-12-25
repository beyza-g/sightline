// Visual parity with design/engine.js (ADR-3).
import { mkdirSync, writeFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

import { CAMERAS, MAP_CAMERAS } from './cameras'

const THRESHOLD = 0.1
const MAX_DIFFERENT = 0.005

const decode = (dataUrl: string) =>
  PNG.sync.read(Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'))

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

for (const name of MAP_CAMERAS) {
  // eslint-disable-next-line playwright/expect-expect
  test.fixme(name, () => {})
}
