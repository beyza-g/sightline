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

// The hierarchy of the v2 map (docs/v2-visual-spec.md §6): the stage leads. No baseline needed.
for (const [name, stage, seats] of [
  // Boxes in CSS pixels: [x, y, width, height].
  ['map-overview-desktop', [560, 110, 320, 200], [150, 420, 1140, 380]],
  ['map-overview-mobile', [134, 295, 122, 60], [10, 380, 370, 170]],
] as const) {
  test(`${name}: the stage is the brightest part`, async ({ page }) => {
    await open(page)
    const image = PNG.sync.read(
      await render(
        page,
        CAMERAS.find((c) => c.name === name)!,
      ),
    )
    const mean = ([x0, y0, width, height]: readonly [number, number, number, number]) => {
      let sum = 0
      for (let y = y0; y < y0 + height; y++) {
        for (let x = x0; x < x0 + width; x++) {
          const i = (y * image.width + x) * 4
          const [r, g, b] = [image.data[i]!, image.data[i + 1]!, image.data[i + 2]!]
          sum += 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
      }
      return sum / (width * height)
    }
    console.log(name, mean(stage).toFixed(1), mean(seats).toFixed(1))
    expect(mean(stage)).toBeGreaterThan(1.5 * mean(seats))
  })
}

// A repeated grain tile shows as faint squares on the open ground.
test('map-overview-desktop: the grain has no repeating tile', async ({ page }) => {
  await open(page)
  const camera = CAMERAS.find((c) => c.name === 'map-overview-desktop')!
  const { data, width } = PNG.sync.read(await render(page, camera))
  const value = (x: number, y: number) => {
    const i = (y * width + x) * 4
    return data[i]! + data[i + 1]! + data[i + 2]!
  }
  const detail = (x: number, y: number) => value(x, y) - (value(x - 2, y) + value(x + 2, y)) / 2
  /** 1 when the picture repeats after this many pixels, near 0 for noise. */
  const repeats = (dx: number, dy: number) => {
    let product = 0
    let square = 0
    // Open ground, between the header and Sağ Yan.
    for (let y = 10; y < 90; y++) {
      for (let x = 960; x < 1090; x++) {
        product += detail(x, y) * detail(x + dx, y + dy)
        square += detail(x, y) ** 2
      }
    }
    return product / square
  }
  for (const size of [64, 128]) {
    expect(Math.abs(repeats(size, 0))).toBeLessThan(0.2)
    expect(Math.abs(repeats(0, size))).toBeLessThan(0.2)
  }
})

// Hard edges make the trees read as dark blocks. The means of 4 px boxes leave the grain out.
test('map-overview-desktop: the trees have no hard edges', async ({ page }) => {
  await open(page)
  const camera = CAMERAS.find((c) => c.name === 'map-overview-desktop')!
  const { data, width } = PNG.sync.read(await render(page, camera))
  const mean = (x0: number, y0: number) => {
    let sum = 0
    for (let y = y0; y < y0 + 4; y++) {
      for (let x = x0; x < x0 + 4; x++) {
        const i = (y * width + x) * 4
        sum += data[i]! + data[i + 1]! + data[i + 2]!
      }
    }
    return sum / 48 // 16 pixels, 3 channels
  }
  let steepest = 0
  // The top right corner and the left edge, outside the venue.
  for (const [left, top, right, bottom] of [
    [1200, 0, 1432, 380],
    [0, 0, 120, 380],
  ] as const) {
    for (let y = top; y < bottom; y += 4) {
      for (let x = left; x < right; x += 4) {
        const here = mean(x, y)
        steepest = Math.max(
          steepest,
          Math.abs(here - mean(x + 4, y)),
          Math.abs(here - mean(x, y + 4)),
        )
      }
    }
  }
  console.log('steepest tree edge', steepest.toFixed(2))
  expect(steepest).toBeLessThan(6)
})

// The depth of the seat view (spec §7): the stage leads, and the night falls off to navy.
for (const [name, stage] of [
  ['view-D7-4', [250, 110, 380, 170]],
  ['view-H11-12', [180, 120, 400, 160]],
  ['view-pit-0-5', [150, 90, 500, 230]],
] as const) {
  test(`${name}: the stage is the brightest part, and the foreground is dark`, async ({ page }) => {
    await open(page)
    const { data, width } = PNG.sync.read(
      await render(
        page,
        CAMERAS.find((c) => c.name === name)!,
      ),
    )
    const mean = ([x0, y0, w, h]: readonly [number, number, number, number]) => {
      let sum = 0
      for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) {
          const i = (y * width + x) * 4
          sum += 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!
        }
      }
      return sum / (w * h)
    }
    const foreground = mean([0, 480, 800, 80])
    console.log(name, mean(stage).toFixed(1), foreground.toFixed(1))
    expect(mean(stage)).toBeGreaterThan(4 * foreground)
    expect(foreground).toBeLessThan(30)
  })
}

// The wall is a backdrop (ADR-20): darker than the key light, and without a bright middle.
test('view-D7-4: the LED wall is darker than the key light and even', async ({ page }) => {
  await open(page)
  const camera = CAMERAS.find((c) => c.name === 'view-D7-4')!
  const { data, width } = PNG.sync.read(await render(page, camera))
  const mean = (x0: number, y0: number, w: number, h: number) => {
    let sum = 0
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const i = (y * width + x) * 4
        sum += 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!
      }
    }
    return sum / (w * h)
  }
  const wall = mean(260, 140, 420, 110)
  const middle = mean(430, 170, 60, 60)
  const floor = mean(330, 284, 200, 8)
  console.log('wall', wall.toFixed(1), 'middle', middle.toFixed(1), 'floor', floor.toFixed(1))
  expect(wall).toBeLessThan(0.75 * floor)
  expect(middle).toBeLessThan(1.35 * wall)
})
