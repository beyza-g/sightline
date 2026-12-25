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

/** The camera glides for 700 ms. A focused control or a click needs the end position. */
const glide = (page: Page) => page.waitForTimeout(850) // eslint-disable-line playwright/no-wait-for-timeout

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
    await expect(focused(page)).toHaveAttribute('aria-selected', 'true')

    // Outside the grid the arrow keys move the group.
    await tab(page)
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
    await expect(focused(page)).toHaveAttribute('aria-selected', 'true')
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
