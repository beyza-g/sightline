// The venue flow of docs/plan.md, session 5.
import { expect, test, type Page } from '@playwright/test'

const DESKTOP = { width: 1440, height: 900 }
// Points on the page at 1440×900. The map glides to the same camera every time.
const SECTION_B = { x: 541, y: 607 }
const SECTION_D = { x: 899, y: 607 }
const SEAT_D7_4 = { x: 581, y: 559 }

const toast = (page: Page) => page.getByTestId('toast')
const place = (page: Page) => page.getByTestId('selected-place')
const crumbs = (page: Page) => page.getByRole('navigation', { name: 'Konum' })
/** Safari on a Mac reaches buttons with Option+Tab. */
const tab = (page: Page) =>
  page.keyboard.press(
    page.context().browser()!.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab',
  )
const focused = (page: Page) => page.locator(':focus')

/** The camera glides for up to 850 ms. A focused control or a click needs the end position. */
const glide = (page: Page) => page.waitForTimeout(1000) // eslint-disable-line playwright/no-wait-for-timeout

async function openVenue(page: Page, size = 3) {
  await page.goto('/mekan')
  await page.getByRole('button', { name: `${size} kişi`, exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // The canvas draws once its images are there.
  await page.waitForLoadState('networkidle') // eslint-disable-line playwright/no-networkidle
}

async function openD(page: Page) {
  await page.mouse.click(SECTION_D.x, SECTION_D.y)
  await expect(crumbs(page)).toContainText('D Blok')
  await glide(page)
}

test.describe('desktop', () => {
  test.use({ viewport: DESKTOP })

  test('"Tüm mekân" is off on the overview, and on in a section', async ({ page }) => {
    await openVenue(page)
    const overview = page.getByRole('button', { name: 'Tüm mekân' })
    await expect(overview).toHaveAttribute('aria-disabled', 'true')
    await openD(page)
    await expect(overview).toHaveAttribute('aria-disabled', 'false')
    await overview.click()
    await expect(crumbs(page)).toHaveText('Mekân')
    await expect(overview).toHaveAttribute('aria-disabled', 'true')
  })

  test('three people on D7-4', async ({ page }) => {
    await openVenue(page)
    await openD(page)
    await page.mouse.click(SEAT_D7_4.x, SEAT_D7_4.y)
    await expect(place(page)).toContainText('D Blok, sıra 7, koltuk 3–5')
    await expect(place(page)).toContainText('7.350 ₺')
  })

  test('raising the size refits the group, then moves it, each with a toast', async ({ page }) => {
    await openVenue(page)
    await openD(page)
    await page.mouse.click(SEAT_D7_4.x, SEAT_D7_4.y)
    const more = page.getByRole('button', { name: 'Bir kişi artır' })
    await more.click()
    await expect(toast(page)).toContainText('4 kişilik yerin: D Blok, sıra 7')
    for (let size = 5; size <= 7; size++) await more.click()
    await expect(toast(page)).toContainText(
      '7 koltuk burada yan yana sığmadı, en yakın yere taşıdık',
    )
    const label = (await toast(page).innerText()).split('taşıdık: ')[1]!
    await expect(place(page)).toContainText(label)
    await more.click()
    await expect(more).toBeDisabled()
    await expect(place(page)).toContainText('koltuk')
  })

  test('B is entered by click and by wheel, with the same toast and no seat to pick', async ({
    page,
  }) => {
    const soldOut = "B Blok tükendi. D Blok'ta yer var."
    await openVenue(page)
    await page.mouse.click(SECTION_B.x, SECTION_B.y)
    await expect(toast(page)).toContainText(soldOut)
    await expect(crumbs(page)).toContainText('B Blok')
    await glide(page)

    await page.mouse.click(720, 480)
    await expect(toast(page)).toContainText(soldOut)
    await expect(place(page)).toBeEmpty()

    await page.keyboard.press('Escape')
    await expect(toast(page)).toBeEmpty()
    await glide(page)
    await page.mouse.move(SECTION_B.x, SECTION_B.y)
    await page.mouse.wheel(0, -100)
    await expect(crumbs(page)).toContainText('B Blok')
    await expect(toast(page)).toContainText(soldOut)

    await page.getByRole('button', { name: "D Blok'a git" }).click()
    await expect(crumbs(page)).toContainText('D Blok')
  })

  test('the whole selection with the keyboard only', async ({ page }) => {
    await page.goto('/mekan')
    const size = (n: number) => page.getByRole('button', { name: `${n} kişi`, exact: true })
    await expect(size(1)).toBeFocused()
    // Trapped, and Esc is no answer.
    await page.keyboard.press('Shift+Tab')
    await expect(size(8)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Kaç kişisiniz?' })).toBeVisible()
    await tab(page)
    await tab(page)
    await tab(page)
    await page.keyboard.press('Enter')

    const list = page.getByRole('navigation', { name: 'Bölümler' })
    await expect(list.getByRole('button', { name: /^A Blok/ })).toBeFocused()
    for (let i = 0; i < 3; i++) await tab(page)
    await expect(focused(page)).toHaveText("D Blok, 2.450 ₺, Kısıtlı 1.950 ₺'den")
    await page.keyboard.press('Enter')

    await expect(page.getByRole('grid', { name: 'D Blok koltukları' })).toBeAttached()
    await expect(focused(page)).toHaveRole('gridcell')
    await glide(page)
    await page.keyboard.press('Home')
    const row = Number(/Sıra (\d+)/.exec((await focused(page).getAttribute('aria-label'))!)![1])
    for (let i = row; i < 7; i++) await page.keyboard.press('ArrowDown')
    for (let i = 1; i < 4; i++) await page.keyboard.press('ArrowRight')
    await expect(focused(page)).toHaveAccessibleName('Sıra 7, koltuk 4, Boş, 2.450 ₺')

    // The ring is on the seat.
    await expect(focused(page)).toHaveCSS('outline-style', 'solid')
    await expect(focused(page)).toHaveCSS('outline-width', '3px')
    const ring = (await focused(page).boundingBox())!
    expect(Math.abs(ring.x + ring.width / 2 - SEAT_D7_4.x)).toBeLessThan(4)
    expect(Math.abs(ring.y + ring.height / 2 - SEAT_D7_4.y)).toBeLessThan(4)

    await page.keyboard.press('Enter')
    await expect(place(page)).toContainText('Seçili yer: D Blok, sıra 7, koltuk 3–5')
    await expect(page.getByRole('region', { name: 'Seçili yer' })).toBeFocused()

    // Outside the grid the arrow keys move the group.
    await page.keyboard.press('ArrowRight')
    await expect(place(page)).toContainText('D Blok, sıra 7, koltuk 4–6')
  })

  test('Esc gives the focus back to the section in the list', async ({ page }) => {
    await openVenue(page)
    const button = page.getByRole('button', { name: /^F Blok/ })
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(focused(page)).toHaveRole('gridcell')
    await page.keyboard.press('Escape')
    await expect(button).toBeFocused()
    await expect(crumbs(page)).toHaveText('Mekân')
  })

  test('a sold seat offers the nearest place, by keyboard', async ({ page }) => {
    await openVenue(page)
    await page.getByRole('button', { name: /^D Blok/ }).focus()
    await page.keyboard.press('Enter')
    await expect(focused(page)).toHaveRole('gridcell')
    await page.keyboard.press('Home')
    for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowUp')
    await expect(focused(page)).toHaveAccessibleName('Sıra 1, koltuk 1, Dolu')
    await page.keyboard.press('Enter')
    await expect(toast(page)).toContainText('Bu koltuk dolu. 3 yan yana yer için en yakını: D Blok')
    await tab(page)
    await expect(focused(page)).toHaveText('Oraya yerleştir')
    await page.keyboard.press('Enter')
    await expect(place(page)).toContainText('D Blok')
    await expect(page.getByRole('region', { name: 'Seçili yer' })).toBeFocused()
  })

  test('the standing area by keyboard', async ({ page }) => {
    await openVenue(page)
    await page.getByRole('button', { name: /^Ayakta alan/ }).focus()
    await page.keyboard.press('Enter')
    await expect(toast(page)).toContainText('Ayakta alanda duracağın noktaya tıkla')
    await expect(focused(page)).toHaveAccessibleName('Ayakta alan, 3 kişi, 4.950 ₺')
    await page.keyboard.press('Enter')
    await expect(place(page)).toContainText('Ayakta alan, 3 kişi')
  })
})

for (const width of [390, 320]) {
  test.describe(`mobile, ${width} px`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: true })

    test('opens on the overview, with the actions at the bottom and no overflow', async ({
      page,
    }) => {
      const noOverflow = () =>
        page.evaluate(() => {
          const { scrollWidth, scrollHeight, clientWidth, clientHeight } = document.documentElement
          const wide = [...document.querySelectorAll('.venue *')].filter((element) => {
            const box = element.getBoundingClientRect()
            return (
              !element.closest('.sections') &&
              box.width > 1 &&
              (box.left < 0 || box.right > clientWidth + 0.5)
            )
          })
          return [scrollWidth - clientWidth, scrollHeight - clientHeight, wide.length]
        })
      await page.goto('/mekan')
      await expect(page.getByRole('dialog')).toBeVisible()
      expect(await noOverflow()).toEqual([0, 0, 0])
      await page.getByRole('button', { name: '3 kişi', exact: true }).click()
      await expect(crumbs(page)).toHaveText('Mekân')
      await expect(page.getByText('Bir bölüme dokun, yaklaş.')).toBeVisible()
      expect(await noOverflow()).toEqual([0, 0, 0])

      for (const name of ['Tüm mekân', 'Bana öner']) {
        const box = (await page.getByRole('button', { name }).boundingBox())!
        expect(box.y).toBeGreaterThan(844 * 0.75)
        expect(box.y + box.height).toBeLessThanOrEqual(844)
        expect(box.height).toBeGreaterThanOrEqual(44)
      }

      // The widest breadcrumb, with a toast.
      await page.getByRole('button', { name: /^Ayakta alan/ }).focus()
      await page.keyboard.press('Enter')
      await expect(toast(page)).toContainText('dokun')
      expect(await noOverflow()).toEqual([0, 0, 0])
    })
  })
}

test.describe('touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('pinching B open shows the sold-out toast', async ({ page, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test
    test.skip(browserName !== 'chromium', 'touch events come from the Chrome protocol')
    await openVenue(page)
    const client = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...xs: number[]) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: xs.map((x, id) => ({ x, y: 405, id })),
      })
    await touch('touchStart', 127, 147)
    await touch('touchMove', 122, 152)
    await touch('touchMove', 107, 167)
    await touch('touchEnd')
    await expect(crumbs(page)).toContainText('B Blok')
    await expect(toast(page)).toContainText('B Blok tükendi')
  })
})

// Session 6: seat panel, suggestions, compare.
const panel = (page: Page) => page.getByRole('region', { name: 'Seçili yer' })
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Öneriler' })
const compare = (page: Page) => page.getByRole('dialog', { name: 'Karşılaştırma' })
const title = (page: Page) => panel(page).getByRole('heading', { level: 2 })

test.describe('panel, suggestions, compare', () => {
  test.use({ viewport: DESKTOP })

  test('a suggestion flies there and is selected', async ({ page }) => {
    await openVenue(page)
    await page.getByRole('button', { name: 'Bana öner' }).click()
    await expect(sheet(page).getByRole('heading')).toHaveText('3 kişi, yan yana')
    await expect(sheet(page).getByRole('listitem')).toHaveCount(3)
    await expect(sheet(page).getByRole('img').first()).toHaveAccessibleName(
      /^C Blok, sıra 8, koltuk 5–7 konumundan sahne görünümü: Mükemmel görüş, /,
    )
    await sheet(page)
      .getByRole('button', { name: /^Dengeli/ })
      .click()

    await expect(sheet(page)).toHaveCount(0)
    await expect(crumbs(page)).toContainText('H Blok')
    await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
    await expect(panel(page)).toContainText('5.850 ₺')
    await expect(panel(page)).toContainText('Kişi başı 1.950 ₺, hizmet dahil')
    await expect(panel(page)).toBeFocused()

    await panel(page).getByRole('button', { name: 'Bu 3 yerle devam et' }).click()
    await expect(page).toHaveURL('/ozet')
  })

  test('compare three places, then choose one', async ({ page }) => {
    await openVenue(page)
    await openD(page)
    await page.mouse.click(SEAT_D7_4.x, SEAT_D7_4.y)
    const open = panel(page).getByRole('button', { name: 'Karşılaştır' })
    // From the keyboard: Safari does not focus a button on a mouse click.
    await open.focus()
    await page.keyboard.press('Enter')

    const columns = compare(page).locator('.column')
    await expect(columns).toHaveCount(3)
    await expect(columns.locator('h3')).toHaveText([
      'D Blok, sıra 7, koltuk 3–5',
      'H Blok, sıra 11, koltuk 11–13',
      'Sol Yan, sıra 1, koltuk 9–11',
    ])
    await expect(columns.nth(0).locator('.differences li')).toHaveText(['Şu anki seçimin'])
    await expect(columns.nth(1).locator('.differences li')).toHaveText([
      'daha uzak',
      'daha karşıdan',
      '1.500 ₺ daha uygun',
    ])
    await expect(columns.nth(2).locator('.differences li')).toHaveText([
      'daha yakın',
      'daha açılı',
      '3.900 ₺ daha uygun',
    ])

    // The parts line up across the columns, although their chips wrap differently.
    for (const width of [1440, 900]) {
      await page.setViewportSize({ width, height: 900 })
      for (const part of ['h3', '.chips', '.differences', 'button', '.preview']) {
        const boxes = await columns
          .locator(part)
          .evaluateAll((all) => all.map((e) => e.getBoundingClientRect()))
        expect(new Set(boxes.map((box) => Math.round(box.top))).size, `${part}, ${width}`).toBe(1)
      }
    }
    const sizes = await columns
      .locator('.preview')
      .evaluateAll((all) => all.map((e) => `${e.clientWidth}×${e.clientHeight}`))
    expect(new Set(sizes).size).toBe(1)
    await page.setViewportSize(DESKTOP)

    await page.keyboard.press('Escape')
    await expect(compare(page)).toHaveCount(0)
    await expect(open).toBeFocused()

    await open.click()
    await columns
      .nth(2)
      .getByRole('button', { name: /^Bunu seç/ })
      .click()
    await expect(compare(page)).toHaveCount(0)
    await expect(title(page)).toHaveText('Sol Yan, sıra 1, koltuk 9–11')
    await expect(panel(page)).toContainText('3.450 ₺')
    await expect(panel(page)).toBeFocused()
  })

  test('compare fits the window, with every button on screen', async ({ page }) => {
    await openVenue(page)
    await openD(page)
    await page.mouse.click(SEAT_D7_4.x, SEAT_D7_4.y)
    await panel(page).getByRole('button', { name: 'Karşılaştır' }).click()
    const buttons = compare(page).locator('.column button')
    await expect(buttons).toHaveCount(3)

    for (const size of [DESKTOP, { width: 1280, height: 800 }]) {
      await page.setViewportSize(size)
      const label = `${size.width}×${size.height}`
      for (const button of await buttons.all()) {
        await expect(button, label).toBeInViewport({ ratio: 1 })
      }
      const overflow = await compare(page).evaluate((e) => e.scrollHeight - e.clientHeight)
      expect(overflow, label).toBe(0)
    }

    // Lower than 800 px it may scroll, and the buttons stay at the bottom.
    await page.setViewportSize({ width: 1280, height: 600 })
    for (const button of await buttons.all()) {
      await expect(button).toBeInViewport({ ratio: 1 })
    }
  })

  test('Esc closes one layer at a time and gives the focus back', async ({ page }) => {
    await openVenue(page)
    const suggest = page.getByRole('button', { name: 'Bana öner' })
    await suggest.focus()
    await page.keyboard.press('Enter')
    const inner = sheet(page).getByRole('button', { name: 'Karşılaştır' })
    await expect(inner).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(compare(page).getByRole('button', { name: 'Kapat' })).toBeFocused()
    await expect(compare(page)).toContainText('Karşılaştırma buna göre')
    // Trapped, although the sheet is still open under it.
    for (let i = 0; i < 6; i++) await tab(page)
    await expect(compare(page).locator(':focus')).toHaveCount(1)

    await page.keyboard.press('Escape')
    await expect(inner).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    await expect(suggest).toBeFocused()
  })

  test('stepping with the keyboard only', async ({ page }) => {
    await openVenue(page)
    await page.getByRole('button', { name: /^D Blok/ }).focus()
    await page.keyboard.press('Enter')
    await expect(focused(page)).toHaveRole('gridcell')
    await page.keyboard.press('Home')
    const row = Number(/Sıra (\d+)/.exec((await focused(page).getAttribute('aria-label'))!)![1])
    for (let i = row; i < 7; i++) await page.keyboard.press('ArrowDown')
    for (let i = 1; i < 4; i++) await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await expect(panel(page)).toBeFocused()
    await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 3–5')

    // Çizim and ✕, then the four steps.
    const lines = panel(page).getByRole('button', { name: 'Çizim' })
    await tab(page)
    await expect(lines).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(lines).toHaveAttribute('aria-pressed', 'true')
    await tab(page)
    await tab(page)
    await expect(focused(page)).toHaveAccessibleName('Yan koltuk, sola')
    await tab(page)
    await expect(focused(page)).toHaveAccessibleName('Öne, bir sıra')
    await tab(page)
    await expect(focused(page)).toHaveAccessibleName('Arkaya, bir sıra')
    await expect(focused(page)).toHaveAttribute('aria-disabled', 'true')
    await page.keyboard.press('Enter')
    await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 3–5')
    await tab(page)
    await expect(focused(page)).toHaveAccessibleName('Yan koltuk, sağa')

    await page.keyboard.press('Enter')
    await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 4–6')
    await expect(focused(page)).toHaveAccessibleName('Yan koltuk, sağa')
    await page.keyboard.press('ArrowUp')
    await expect(title(page)).toContainText('D Blok, sıra 6')
    await expect(place(page)).toContainText('D Blok, sıra 6')

    // To the end of the row: the button is disabled and keeps the focus.
    const right = focused(page)
    for (let i = 0; i < 12; i++) await page.keyboard.press('Enter')
    await expect(right).toHaveAttribute('aria-disabled', 'true')
    await expect(right).toBeFocused()

    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Escape')
    await expect(panel(page)).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^D Blok/ })).toBeFocused()
  })

  test('a changed chip flashes and is announced; ✕ clears the selection', async ({ page }) => {
    await openVenue(page)
    await page.getByRole('button', { name: 'Bana öner' }).click()
    await sheet(page)
      .getByRole('button', { name: /^En iyi görüş/ })
      .click()
    await panel(page).getByRole('button', { name: 'Detaylar' }).click()
    await expect(panel(page)).toContainText(/Sahneye \d+ m, sahneden .+ açı \d+°/)
    await page.getByRole('button', { name: 'Bana öner' }).click()
    await sheet(page)
      .getByRole('button', { name: /^En uygun fiyat/ })
      .click()
    await expect(panel(page).locator('.chips li.changed').first()).toBeVisible()
    await expect(place(page)).toContainText('Değişen: ')
    await panel(page).getByRole('button', { name: 'Seçimi kapat' }).click()
    await expect(panel(page)).toHaveCount(0)
    await expect(place(page)).toBeEmpty()
  })
})

for (const width of [390, 320]) {
  test.describe(`sheets, ${width} px`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: true })

    test('an open section explains its seat symbols, above the actions', async ({ page }) => {
      await openVenue(page)
      const legend = page.locator('.legend')
      await expect(legend).toHaveCount(0)
      await page.getByRole('button', { name: /^D Blok/ }).press('Enter')
      await expect(legend.getByText('Kısıtlı görüş')).toBeVisible()
      await expect(legend.getByText('Tekerlekli sandalye')).toBeVisible()
      const box = (await legend.boundingBox())!
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      expect(await legend.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
      const actions = (await page.locator('.actions').getByRole('button').first().boundingBox())!
      expect(box.y + box.height).toBeLessThanOrEqual(actions.y)
    })

    test('the panel and the suggestions are bottom sheets without overflow', async ({ page }) => {
      await openVenue(page)
      await page.getByRole('button', { name: 'Bana öner' }).click()
      const overflow = (selector: string) =>
        page.locator(selector).evaluate((e) => e.scrollWidth - e.clientWidth)
      expect(await overflow('.sheet')).toBe(0)
      await sheet(page)
        .getByRole('button', { name: /^Dengeli/ })
        .click()
      await glide(page)
      expect(await overflow('.panel')).toBe(0)

      const box = (await panel(page).boundingBox())!
      expect(box.width).toBe(width)
      expect(Math.round(box.y + box.height)).toBe(844)
      // The actions sit above the sheet.
      const actions = (await page.locator('.actions').getByRole('button').first().boundingBox())!
      expect(actions.y + actions.height).toBeLessThanOrEqual(box.y)
    })

    test('compare shows every part of a place, one under the other', async ({ page }) => {
      await openVenue(page)
      await page.getByRole('button', { name: 'Bana öner' }).click()
      await sheet(page).getByRole('button', { name: 'Karşılaştır' }).click()
      const columns = compare(page).locator('.column')
      await expect(columns).toHaveCount(3)
      for (const column of await columns.all()) {
        const boxes = await column.evaluate((e) =>
          [...e.children].map((child) => {
            const { top, bottom } = child.getBoundingClientRect()
            return { top, bottom }
          }),
        )
        expect(boxes).toHaveLength(5)
        for (let i = 1; i < boxes.length; i++) {
          expect(boxes[i]!.top).toBeGreaterThanOrEqual(boxes[i - 1]!.bottom)
        }
      }
      await columns
        .nth(1)
        .getByRole('button', { name: /^Bunu seç/ })
        .click()
      await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
    })
  })
}

test.describe('quick taps on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    // Firefox has no isMobile.
    isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
  })

  test('three quick taps move exactly three seats, without zooming the page', async ({ page }) => {
    await openVenue(page, 1) // row 7 has no third step for a group of three
    await page.getByRole('button', { name: /^D Blok/ }).press('Enter')
    await expect(focused(page)).toHaveRole('gridcell')
    await page.keyboard.press('Home')
    const row = Number(/Sıra (\d+)/.exec((await focused(page).getAttribute('aria-label'))!)![1])
    for (let i = row; i < 7; i++) await page.keyboard.press('ArrowDown')
    for (let i = 1; i < 3; i++) await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 3')

    const right = panel(page).getByRole('button', { name: 'Yan koltuk, sağa' })
    await expect(right).toHaveCSS('touch-action', 'manipulation')
    await glide(page) // the sheet has slid in
    // Fixed points, as a thumb taps: a button that moved between taps would be missed.
    const box = (await right.boundingBox())!
    for (let i = 0; i < 3; i++) {
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    }

    await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 6')
    await glide(page)
    await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 6')
    expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1)
  })
})

// v1.2, session 2 (ADR-19).
for (const viewport of [DESKTOP, { width: 390, height: 844 }]) {
  test.describe(`Back closes one layer, ${viewport.width} px`, () => {
    test.use({ viewport, hasTouch: viewport.width < 760 })

    const suggest = (page: Page) => page.getByRole('button', { name: 'Bana öner' })
    const section = (page: Page) => page.getByRole('button', { name: /^H Blok/ })
    const position = (page: Page) => page.evaluate(() => window.history.state.position as number)

    /** The ways to close a layer. On a phone the ← of the header is one more. */
    const ways = (page: Page) => ({
      esc: () => page.keyboard.press('Escape'),
      back: () => page.goBack(),
      ...(viewport.width < 760 && {
        arrow: () => page.locator('.header').getByRole('button', { name: 'Tüm mekân' }).click(),
      }),
    })

    /** From the event page to "H Blok, sıra 11, koltuk 11–13", with the focus in the panel. */
    async function openH(page: Page) {
      await page.goto('/')
      await page.getByRole('link', { name: 'Yerini seç' }).first().click()
      await page.getByRole('button', { name: '3 kişi', exact: true }).click()
      await suggest(page).click()
      await sheet(page)
        .getByRole('button', { name: /^Dengeli/ })
        .click()
      await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
      await expect(panel(page)).toBeFocused()
    }

    /** The suggestions and Compare over the open section, from the keyboard. */
    async function openCompare(page: Page) {
      await suggest(page).focus()
      await page.keyboard.press('Enter')
      await expect(sheet(page).getByRole('button', { name: 'Karşılaştır' })).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(compare(page).getByRole('button', { name: 'Kapat' })).toBeFocused()
    }

    test('through every layer, and Forward again', async ({ page }) => {
      await openH(page)
      await openCompare(page)

      await page.goBack()
      await expect(compare(page)).toHaveCount(0)
      await expect(sheet(page).getByRole('button', { name: 'Karşılaştır' })).toBeFocused()
      await page.goBack()
      await expect(sheet(page)).toHaveCount(0)
      await expect(suggest(page)).toBeFocused()
      await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
      await page.goBack()
      await expect(crumbs(page)).toHaveText('Mekân')
      await expect(panel(page)).toHaveCount(0)
      await expect(page).toHaveURL('/mekan')

      await page.goForward()
      await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
      await page.goForward()
      await expect(sheet(page)).toBeVisible()
      await page.goForward()
      await expect(compare(page)).toBeVisible()

      for (let i = 0; i < 3; i++) await page.goBack()
      await expect(crumbs(page)).toHaveText('Mekân')
      await page.goBack()
      await expect(page).toHaveURL('/')
    })

    test('a reload keeps the open layers', async ({ page }) => {
      await openH(page)
      await openCompare(page)
      await page.reload()
      await expect(compare(page).locator('.column')).toHaveCount(3)
      await page.goBack()
      await expect(compare(page)).toHaveCount(0)
      await expect(sheet(page)).toBeVisible()
      await page.goBack()
      await expect(sheet(page)).toHaveCount(0)
      await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
      await page.goBack()
      await expect(crumbs(page)).toHaveText('Mekân')
      await expect(page).toHaveURL('/mekan')
    })

    test('the summary goes back to the open section', async ({ page }) => {
      await openH(page)
      await panel(page).getByRole('button', { name: 'Bu 3 yerle devam et' }).click()
      await expect(page).toHaveURL('/ozet')
      await page.goBack()
      await expect(page).toHaveURL('/mekan')
      await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
      await page.goBack()
      await expect(crumbs(page)).toHaveText('Mekân')
      await expect(page).toHaveURL('/mekan')
    })

    test('Esc, the buttons and Back end in the same state', async ({ page }) => {
      await openH(page)
      const open = await position(page)
      const { esc, back } = ways(page)
      const closeCompare = () => compare(page).getByRole('button', { name: 'Kapat' }).click()
      const closeSheet = () => sheet(page).getByRole('button', { name: 'Kapat' }).click()
      for (const [first, second] of [
        [esc, esc],
        [back, back],
        [closeCompare, closeSheet],
      ] as const) {
        await openCompare(page)
        await expect.poll(() => position(page)).toBe(open + 2)
        await first()
        await expect(sheet(page).getByRole('button', { name: 'Karşılaştır' })).toBeFocused()
        await expect.poll(() => position(page)).toBe(open + 1)
        await second()
        await expect(suggest(page)).toBeFocused()
        await expect.poll(() => position(page)).toBe(open)
      }

      // The section, opened from the list.
      await page.goBack()
      await expect(crumbs(page)).toHaveText('Mekân')
      for (const close of Object.values(ways(page))) {
        await section(page).focus()
        await page.keyboard.press('Enter')
        await expect(focused(page)).toHaveRole('gridcell')
        await expect.poll(() => position(page)).toBe(open)
        await panel(page).focus()
        await close()
        await expect(crumbs(page)).toHaveText('Mekân')
        await expect(panel(page)).toHaveCount(0)
        await expect(section(page)).toBeFocused()
        await expect.poll(() => position(page)).toBe(open - 1)
      }
    })
  })
}
