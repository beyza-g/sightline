// The venue flow of docs/plan.md, session 5.
import { expect, test, type Page } from '@playwright/test'

import {
  answerSize,
  boxOf,
  choose,
  DESKTOP,
  enterSection,
  expectOverview,
  expectSection,
  focusSeats,
  glide,
  handle,
  menu,
  openSection,
  openVenue,
  panel,
  PHONE_B,
  pickSeat,
  proceedButton,
  SEAT_D7_4,
  SECTIONS,
  showDetails,
  suggestion,
  title,
} from './helpers'

const toast = (page: Page) => page.getByTestId('toast')
const place = (page: Page) => page.getByTestId('selected-place')
/** Safari on a Mac reaches buttons with Option+Tab. */
const tab = (page: Page) =>
  page.keyboard.press(
    page.context().browser()!.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab',
  )
const focused = (page: Page) => page.locator(':focus')
/** Blok ▾ by the keyboard: open, type the start of a name, Enter. */
async function chooseByKeyboard(page: Page, name: string) {
  await menu(page, 'Blok').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('option').first()).toBeAttached()
  await page.keyboard.type(name)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('listbox')).toHaveCount(0)
}
/** The open D Blok without a seat, with the focus on its seats. */
async function seatsOfD(page: Page) {
  await enterSection(page, 'D')
  await focusSeats(page)
  await expect(focused(page)).toHaveRole('gridcell')
}

test.describe('desktop', () => {
  test.use({ viewport: DESKTOP })

  test('the overview has the card, and a section has "Tüm mekân"', async ({ page }) => {
    await openVenue(page)
    const overview = page.getByRole('button', { name: 'Tüm mekân' })
    const card = page.getByRole('heading', { name: 'Nereden izlemek istersin?' })
    await expect(card).toBeVisible()
    await expect(overview).toHaveCount(0)
    await expect(menu(page, 'Sıra')).toHaveAttribute('aria-disabled', 'true')
    await expect(menu(page, 'Koltuk')).toHaveAttribute('aria-disabled', 'true')
    await openSection(page, 'D')
    await expect(card).toHaveCount(0)
    await expect(menu(page, 'Sıra')).not.toHaveAttribute('aria-disabled')
    await expect(page.locator('p.price')).toContainText('Kişi başı 2.450 ₺')
    await overview.focus()
    await page.keyboard.press('Enter')
    await expectSection(page, null)
    await expect(menu(page, 'Blok')).toBeFocused()
  })

  test('a zoom button with no step left is off, to the eye and to assistive tech', async ({
    page,
  }) => {
    await openVenue(page)
    const zoomIn = page.getByRole('button', { name: 'Yakınlaştır' })
    const zoomOut = page.getByRole('button', { name: 'Uzaklaştır' })
    const expectOff = async (button: typeof zoomIn, off: boolean) => {
      await expect(button).toHaveAttribute('aria-disabled', String(off))
      await expect(button).toHaveCSS('color', off ? 'rgb(132, 146, 188)' : 'rgb(255, 255, 255)')
    }

    await expectOff(zoomOut, true)
    await zoomIn.click()
    await zoomIn.click()
    await expectOff(zoomIn, true)
    await expectOff(zoomOut, false)
    await zoomOut.click()
    await zoomOut.click()
    await expectOff(zoomOut, true)

    // D has two steps of its own. − stays on at the bottom of them: it leads back to the overview.
    await glide(page) // or the click lands on a moving map
    await openSection(page, 'D')
    await zoomIn.click()
    await zoomIn.click()
    await expectOff(zoomIn, true)
    await zoomOut.click()
    await zoomOut.click()
    await expectOff(zoomOut, false)
    await expectSection(page, 'D Blok')
    await zoomOut.click()
    await expectSection(page, null)
    await expectOff(zoomOut, true)
  })

  test('the header leads back to the event', async ({ page }) => {
    await openVenue(page)
    const header = page.locator('.site-header')
    await expect(header).toContainText('12 Haziran 2027, Cumartesi · Yamaç Açıkhava')
    await header.getByRole('link', { name: 'Etkinlik NOVA ECHO' }).click()
    await expect(page).toHaveURL('/')
  })

  test('three people on D7-4', async ({ page }) => {
    await openVenue(page)
    await openSection(page, 'D')
    await pickSeat(page)
    await expect(place(page)).toContainText('D Blok, sıra 7, koltuk 3–5')
    await expect(place(page)).toContainText('7.350 ₺')
  })

  test('the first flight holds up neither a step nor "devam et"', async ({ page }) => {
    await openVenue(page)
    await openSection(page, 'D')
    await pickSeat(page)
    // Both within the 1.2 s of the flight.
    await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 3–5')
    await page.keyboard.press('ArrowUp')
    await expect(title(page)).toContainText('sıra 6')
    await proceedButton(page).click()
    await expect(page).toHaveURL(/\/ozet$/)
  })

  test('raising the size refits the group, then moves it, each with a toast', async ({ page }) => {
    await openVenue(page)
    await openSection(page, 'D')
    await pickSeat(page)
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
    await page.mouse.click(SECTIONS.B.x, SECTIONS.B.y)
    await expect(toast(page)).toContainText(soldOut)
    await expectSection(page, 'B Blok')
    await glide(page)

    await page.mouse.click(720, 480)
    await expect(toast(page)).toContainText(soldOut)
    await expect(place(page)).toBeEmpty()

    await page.keyboard.press('Escape')
    await expect(toast(page)).toBeEmpty()
    await glide(page)
    await page.mouse.move(SECTIONS.B.x, SECTIONS.B.y)
    await page.mouse.wheel(0, -100)
    await expectSection(page, 'B Blok')
    await expect(toast(page)).toContainText(soldOut)

    await page.getByRole('button', { name: "D Blok'a git" }).click()
    await expectSection(page, 'D Blok')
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

    await expect(menu(page, 'Blok')).toBeFocused()
    await chooseByKeyboard(page, 'D')
    await expect(title(page)).toContainText('D Blok, sıra ')
    await expect(menu(page, 'Blok')).toBeFocused()
    for (const [name, option] of [
      ['Sıra', '7'],
      ['Koltuk', '3'],
    ] as const) {
      await tab(page)
      await expect(menu(page, name)).toBeFocused()
      await page.keyboard.press('Enter')
      await page.keyboard.type(option)
      await page.keyboard.press('Enter')
    }
    await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 3–5')

    // Outside the grid the arrow keys move the group.
    await page.keyboard.press('ArrowRight')
    await expect(place(page)).toContainText('D Blok, sıra 7, koltuk 4–6')
  })

  test('the seats of an open section by keyboard, with the ring on the seat', async ({ page }) => {
    await openVenue(page)
    await seatsOfD(page)
    await page.keyboard.press('Home')
    const row = Number(/Sıra (\d+)/.exec((await focused(page).getAttribute('aria-label'))!)![1])
    for (let i = row; i < 7; i++) await page.keyboard.press('ArrowDown')
    for (let i = 1; i < 4; i++) await page.keyboard.press('ArrowRight')
    await expect(focused(page)).toHaveAccessibleName('Sıra 7, koltuk 4, Boş, 2.450 ₺')

    await expect(focused(page)).toHaveCSS('outline-style', 'solid')
    await expect(focused(page)).toHaveCSS('outline-width', '3px')
    const ring = (await focused(page).boundingBox())!
    expect(Math.abs(ring.x + ring.width / 2 - SEAT_D7_4.x)).toBeLessThan(4)
    expect(Math.abs(ring.y + ring.height / 2 - SEAT_D7_4.y)).toBeLessThan(4)

    await page.keyboard.press('Enter')
    await expect(place(page)).toContainText('Seçili yer: D Blok, sıra 7, koltuk 3–5')
    await expect(panel(page)).toBeFocused()
  })

  test('Esc gives the focus back to Blok ▾', async ({ page }) => {
    await openVenue(page)
    await chooseByKeyboard(page, 'F')
    await expectSection(page, 'F Blok')
    await focusSeats(page)
    await page.keyboard.press('Escape')
    await expect(menu(page, 'Blok')).toBeFocused()
    await expectOverview(page, 'F Blok')
  })

  test('a sold seat offers the nearest place, by keyboard', async ({ page }) => {
    await openVenue(page)
    await seatsOfD(page)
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
    await chooseByKeyboard(page, 'Ayakta')
    await expect(toast(page)).toContainText('Ayakta alanda duracağın noktaya tıkla')
    await page.getByRole('button', { name: 'Ayakta alan, 3 kişi, 4.950 ₺' }).focus()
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
            return box.width > 1 && (box.left < 0 || box.right > clientWidth + 0.5)
          })
          return [scrollWidth - clientWidth, scrollHeight - clientHeight, wide.length]
        })
      await page.goto('/mekan')
      await expect(page.getByRole('dialog')).toBeVisible()
      expect(await noOverflow()).toEqual([0, 0, 0])
      await page.getByRole('button', { name: '3 kişi', exact: true }).click()
      await expectSection(page, null)
      await expect(page.getByText('ya da bir bölüme dokun, yaklaş')).toBeVisible()
      expect(await noOverflow()).toEqual([0, 0, 0])

      await expect(page.getByRole('button', { name: 'Tüm mekân' })).toHaveCount(0)
      const box = (await page.getByRole('button', { name: 'Bana öner' }).boundingBox())!
      expect(box.y).toBeGreaterThan(844 * 0.75)
      expect(box.y + box.height).toBeLessThanOrEqual(844)
      expect(box.height).toBeGreaterThanOrEqual(44)
      const key = page.locator('.key')
      expect(await key.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
      expect((await key.boundingBox())!.height).toBeLessThan(40) // one line

      // The widest breadcrumb, with a toast.
      await choose(page, 'Blok', 'Ayakta alan')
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
        touchPoints: xs.map((x, id) => ({ x, y: 430, id })),
      })
    await touch('touchStart', 127, 147)
    await touch('touchMove', 122, 152)
    await touch('touchMove', 107, 167)
    await touch('touchEnd')
    await expectSection(page, 'B Blok')
    await expect(toast(page)).toContainText('B Blok tükendi')
  })
})

// Session 6: seat panel, suggestions, compare.
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Öneriler' })
const compare = (page: Page) => page.getByRole('dialog', { name: 'Karşılaştırma' })

test.describe('panel, suggestions, compare', () => {
  test.use({ viewport: DESKTOP })

  test('a suggestion flies there and is selected', async ({ page }) => {
    await openVenue(page)
    await page.getByRole('button', { name: 'Bana öner' }).click()
    await expect(sheet(page).getByRole('heading', { level: 2 })).toHaveText('Sana 3 öneri')
    await expect(sheet(page).getByRole('listitem')).toHaveCount(3)
    await expect(sheet(page).getByRole('img').first()).toHaveAccessibleName(
      /^C Blok, sıra 8, koltuk 5–7 konumundan sahne görünümü: Mükemmel görüş, /,
    )
    await suggestion(page, 'Dengeli').click()

    await expect(sheet(page)).toHaveCount(0)
    await expectSection(page, 'H Blok')
    await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
    await expect(panel(page)).toContainText('5.850 ₺')
    await expect(panel(page)).toContainText('Kişi başı 1.950 ₺, hizmet dahil')
    await expect(panel(page)).toBeFocused()

    await panel(page).getByRole('button', { name: 'Bu 3 yerle devam et' }).click()
    await expect(page).toHaveURL('/ozet')
  })

  test('compare three places, then choose one', async ({ page }) => {
    await openVenue(page)
    await openSection(page, 'D')
    await pickSeat(page)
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
    // The current place is first and amber, with its rating and price; the others have two lines.
    await expect(columns.nth(0)).toHaveClass(/current/)
    await expect(columns.nth(0).locator('.top-left')).toHaveText('Şu anki seçimin')
    await expect(columns.nth(0)).toContainText('Mükemmel görüş')
    await expect(columns.nth(0)).toContainText('Kişi başı 2.450 ₺, hizmet dahil')
    await expect(columns.nth(1).locator('.lines li')).toHaveText([
      'Mükemmel görüş,  Aynı görüş',
      '1.500 ₺ daha uygun',
    ])
    await expect(columns.nth(2).locator('.lines li')).toHaveText([
      'Kısıtlı görüş,  Daha zayıf görüş',
      '3.900 ₺ daha uygun',
    ])
    await expect(columns.getByRole('button')).toHaveText([
      /^Bununla kal/,
      /^H Blok'a geç/,
      /^Sol Yan'a geç/,
    ])

    // The parts line up across the cards.
    for (const width of [1440, 1280, 1024]) {
      await page.setViewportSize({ width, height: 900 })
      for (const part of ['h3', '.inset', 'button', '.view']) {
        const boxes = await columns
          .locator(part)
          .evaluateAll((all) => all.map((e) => e.getBoundingClientRect()))
        expect(new Set(boxes.map((box) => Math.round(box.top))).size, `${part}, ${width}`).toBe(1)
      }
    }
    // Below that the cards of a phone show.
    await page.setViewportSize({ width: 1023, height: 720 })
    await expect(columns).toHaveCount(0)
    await expect(compare(page).locator('.card')).toHaveCount(3)
    await page.setViewportSize(DESKTOP)

    await page.keyboard.press('Escape')
    await expect(compare(page)).toHaveCount(0)
    await expect(open).toBeFocused()

    await open.click()
    await columns
      .nth(2)
      .getByRole('button', { name: /^Sol Yan'a geç/ })
      .click()
    await expect(compare(page)).toHaveCount(0)
    await expect(title(page)).toHaveText('Sol Yan, sıra 1, koltuk 9–11')
    await expect(panel(page)).toContainText('3.450 ₺')
    await expect(panel(page)).toBeFocused()
  })

  for (const size of [1, 2, 8]) {
    for (const [width, height, card, view] of [
      [1440, 800, 448, 322],
      [1280, 720, 395, 320],
      [1024, 720, 309, 290],
    ] as const) {
      test(`compare fits ${width}×${height}, for ${size}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await openVenue(page, size)
        await page.getByRole('button', { name: 'Bana öner' }).click()
        await sheet(page).getByRole('button', { name: 'Karşılaştır' }).click()
        const columns = compare(page).locator('.column')
        await expect(columns).toHaveCount(3)
        await glide(page) // past the slide-in
        await expect(columns.nth(0)).not.toHaveClass(/current/)
        await expect(compare(page)).not.toContainText('Şu anki seçimin')
        await expect(columns.nth(0).locator('.top-left')).toHaveText('En iyi görüş')
        await expect(columns.nth(0).getByRole('button')).toHaveText(/ Blok'u seç/)
        expect(await compare(page).evaluate((e) => e.scrollHeight - e.clientHeight)).toBe(0)
        for (const column of await columns.all()) {
          await expect(column).toBeInViewport({ ratio: 1 })
          expect(Math.abs((await column.boundingBox())!.width - card)).toBeLessThanOrEqual(1)
          const box = (await column.locator('.view').boundingBox())!
          expect(Math.abs(box.height - view)).toBeLessThanOrEqual(1)
          expect((await boxOf(column.getByRole('button'))).height).toBe(56)
          const wide = await column
            .locator('.title, .facts, .text')
            .evaluateAll((all) => all.map((e) => e.scrollWidth - e.clientWidth))
          expect(Math.max(...wide)).toBeLessThanOrEqual(0)
        }
        for (const line of await columns.locator('.lines li').all()) {
          expect((await line.boundingBox())!.height).toBeLessThan(28)
          await expect(line).toHaveCSS('color', 'rgb(10, 20, 51)')
        }
        // Wide and high windows: at most 1,400 px, and only the views grow.
        await page.setViewportSize({ width: 1920, height: 1000 })
        // A slow machine may still end the slide-in.
        const span = async () => {
          const [first, last] = [await boxOf(columns.nth(0)), await boxOf(columns.nth(2))]
          return Math.round(last.x + last.width - first.x)
        }
        await expect.poll(span).toBe(1400)
        expect((await boxOf(columns.nth(0).locator('.view'))).height).toBe(522)
      })
    }
  }

  test('compare in a low window keeps every button on screen', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 })
    await openVenue(page)
    await page.getByRole('button', { name: 'Bana öner' }).click()
    await sheet(page).getByRole('button', { name: 'Karşılaştır' }).click()
    await glide(page)
    for (const button of await compare(page).locator('.column button').all()) {
      await expect(button).toBeInViewport({ ratio: 1 })
    }
  })

  for (const width of [1440, 1280, 1180, 1000, 761]) {
    test(`"Karşılaştır" is a button beside "Detaylar", ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 720 })
      await page.goto('/mekan')
      await answerSize(page, 8)
      await page.getByRole('button', { name: 'Bana öner' }).click()
      await suggestion(page, 'En iyi görüş').click()
      const box = (name: string) => boxOf(panel(page).getByRole('button', { name, exact: true }))
      const [details, compareBox] = [await box('Detaylar'), await box('Karşılaştır')]
      expect(compareBox.height).toBe(52)
      expect(details.height).toBeGreaterThanOrEqual(44)
      expect(compareBox.x).toBeGreaterThan(details.x + details.width)
      expect(compareBox.y + 26).toBeCloseTo(details.y + details.height / 2, 0)
      expect((await boxOf(proceedButton(page))).height).toBe(52)
      await expect(proceedButton(page)).toBeInViewport({ ratio: 1 })
      // The rating has its bars before the words.
      await expect(panel(page).locator('.name .rating')).toHaveText('Mükemmel görüş')
      await expect(panel(page).locator('.name .rating .bars i.on')).toHaveCount(3)
    })
  }

  test('the view is large, and every button stays on screen', async ({ page }) => {
    await openVenue(page)
    await openSection(page, 'D')
    await pickSeat(page)
    await glide(page)
    const view = (await panel(page).locator('.preview').boundingBox())!
    expect(Math.abs(view.width - 835)).toBeLessThanOrEqual(2)
    expect(Math.abs(view.height - 566)).toBeLessThanOrEqual(4)

    await panel(page).getByRole('button', { name: 'Detaylar' }).click()
    await expect(proceedButton(page)).toBeInViewport({ ratio: 1 })
    await page.setViewportSize({ width: 1440, height: 700 })
    // The seats of the grid are on the map, which may be panned.
    const buttons = page.locator('.venue button:visible:not([role=gridcell])')
    for (const button of await buttons.all()) await expect(button).toBeInViewport({ ratio: 1 })
  })

  for (const width of [1440, 1180, 761]) {
    test(`the controls of the map do not cover each other, ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await openVenue(page)
      const overlaps = () =>
        page.evaluate(() => {
          const all = '.header > *, .zoom, .actions, .key, .legend, .price, .card, .panel'
          const boxes = [...document.querySelectorAll('.venue')]
            .flatMap((venue) => [...venue.querySelectorAll(all)])
            .filter((element) => !element.closest('.panel') || element.matches('.panel'))
            .map((element) => [element.className, element.getBoundingClientRect()] as const)
          return boxes.flatMap(([name, a], i) =>
            boxes
              .slice(i + 1)
              .filter(
                ([, b]) =>
                  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
              )
              .map(([other]) => `${name} / ${other}`),
          )
        })
      expect(await overlaps()).toEqual([])
      await enterSection(page, 'D')
      expect(await overlaps()).toEqual([])
      await choose(page, 'Sıra', 'Sıra 7')
      await expect(panel(page)).toBeVisible()
      await glide(page)
      expect(await overlaps()).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    })
  }

  test('Esc closes one layer at a time and gives the focus back', async ({ page }) => {
    await openVenue(page)
    const suggest = page.getByRole('button', { name: 'Bana öner' })
    await suggest.focus()
    await page.keyboard.press('Enter')
    const inner = sheet(page).getByRole('button', { name: 'Karşılaştır' })
    await expect(inner).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(compare(page).getByRole('button', { name: 'Kapat' })).toBeFocused()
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
    await seatsOfD(page)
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
    await expect(page.locator('.panel')).toHaveCount(0)
    await expect(menu(page, 'Blok')).toBeFocused()
  })

  test('a changed chip flashes and is announced; ✕ clears the selection', async ({ page }) => {
    await openVenue(page)
    await page.getByRole('button', { name: 'Bana öner' }).click()
    await suggestion(page, 'En iyi görüş').click()
    await panel(page).getByRole('button', { name: 'Detaylar' }).click()
    await expect(panel(page)).toContainText(/Sahneye \d+ m, sahneden .+ açı \d+°/)
    await page.getByRole('button', { name: 'Bana öner' }).click()
    await suggestion(page, 'En uygun fiyat').click()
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
      await enterSection(page, 'D')
      await expect(legend.getByText('Kısıtlı')).toBeVisible()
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
      await suggestion(page, 'Dengeli').click()
      await glide(page)
      expect(await overflow('.bottom-sheet')).toBe(0)

      const box = (await panel(page).boundingBox())!
      expect(box.width).toBe(width)
      expect(Math.round(box.y + box.height)).toBe(844)
      // The actions sit above the sheet.
      const actions = (await page.locator('.actions').getByRole('button').first().boundingBox())!
      expect(actions.y + actions.height).toBeLessThanOrEqual(box.y)
    })

    test('each suggestion card and its number on the map stay in step', async ({ page }) => {
      await openVenue(page)
      await page.getByRole('button', { name: 'Bana öner' }).click()
      await expect(sheet(page).getByRole('heading', { level: 2 })).toHaveText('Sana 3 öneri')
      const marker = (n: number) => sheet(page).getByRole('button', { name: `Öneri ${n}: ` })
      const card = (n: number) =>
        sheet(page)
          .getByRole('listitem')
          .nth(n - 1)
      await expect(marker(1)).toHaveAttribute('aria-current', 'true')
      await glide(page)

      // Every number is on the screen, above the sheet.
      const top = (await page.locator('.sheet').boundingBox())!.y
      for (const n of [1, 2, 3]) {
        const box = (await marker(n).boundingBox())!
        expect(box.x, `${n}`).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width, `${n}`).toBeLessThanOrEqual(width)
        expect(box.y + box.height / 2, `${n}`).toBeLessThan(top)
      }

      await marker(3).click()
      await expect(marker(3)).toHaveAttribute('aria-current', 'true')
      await expect(card(3)).toBeInViewport({ ratio: 0.9 })
      await card(1).evaluate((e) => e.parentElement!.scrollTo({ left: 0 }))
      await expect(marker(1)).toHaveAttribute('aria-current', 'true')
      await card(2).evaluate((e) => e.scrollIntoView({ inline: 'start', block: 'nearest' }))
      await expect(marker(2)).toHaveAttribute('aria-current', 'true')

      await suggestion(page, 'Dengeli').click()
      await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
    })

    test('a restricted suggestion is marked by more than its colour', async ({ page }) => {
      await openVenue(page, 2)
      await page.getByRole('button', { name: 'Bana öner' }).click()
      // Every card says its rating in words and in bars, and a restricted one says what is hidden.
      for (const item of await sheet(page).getByRole('listitem').all()) {
        await expect(item).toContainText(/(Mükemmel|İyi|Kısıtlı) görüş/)
        const restricted = (await item.innerText()).includes('Kısıtlı görüş')
        await expect(item.locator('.facts .bars i.on')).toHaveCount(restricted ? 1 : 3)
      }
      await expect(sheet(page).getByText('Sağ ekran görünmüyor')).toHaveCount(1)
    })

    test('compare has every place at once, without a selection', async ({ page }) => {
      await openVenue(page)
      await page.getByRole('button', { name: 'Bana öner' }).click()
      await sheet(page).getByRole('button', { name: 'Karşılaştır' }).click()
      const cards = compare(page).locator('.card')
      await expect(cards).toHaveCount(3)
      await expect(cards.locator('.top-left')).toHaveText([
        'En iyi görüş',
        'Dengeli',
        'En uygun fiyat',
      ])
      await expect(compare(page)).toContainText('Diğer iki öneri')
      await expect(compare(page)).not.toContainText('Şu anki seçimin')
      await expect(cards.getByRole('button')).toHaveText([
        /^C Blok'u seç/,
        /^H Blok'u/,
        /^Sol Yan'ı/,
      ])
      // The first card has its rating in full; the others have two lines against it.
      await expect(cards.nth(0)).toContainText('Mükemmel görüş')
      await expect(cards.nth(1).locator('.lines li')).toHaveText([
        'Mükemmel görüş,  Aynı görüş',
        '1.500 ₺ daha uygun',
      ])
      await expect(cards.nth(2).locator('.lines li')).toHaveText([
        'Kısıtlı görüş,  Daha zayıf görüş',
        '3.900 ₺ daha uygun',
      ])
      await cards.nth(1).getByRole('button').click()
      await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')

      await showDetails(page)
      await panel(page)
        .getByRole('button', { name: /^Başka yerlerle karşılaştır/ })
        .click()
      await expect(cards.nth(0).locator('.top-left')).toHaveText('Şu anki seçimin')
      await expect(compare(page)).toContainText('Ya da bunlardan birine geç')
      await expect(cards.getByRole('button')).toHaveText([
        /^Bununla kal/,
        /^C Blok'a geç/,
        /^Sol Yan'a geç/,
      ])
      await page.goBack()
      await expect(compare(page)).toHaveCount(0)
      await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
    })
  })
}

// v1.5: the suggestions beside the map on desktop (ADR-19).
test.describe('suggestions on desktop', () => {
  const marker = (page: Page, n: number) =>
    sheet(page).getByRole('button', { name: new RegExp(`^Öneri ${n}: `) })
  const card = (page: Page, n: number) =>
    sheet(page)
      .getByRole('listitem')
      .nth(n - 1)
  const suggest = (page: Page) => page.getByRole('button', { name: 'Bana öner' })

  for (const [width, height, cardHeight] of [
    [1440, 800, 204],
    [1280, 720, 177],
  ] as const) {
    for (const size of [1, 2, 5, 8]) {
      test(`${width}×${height}, for ${size}: all three fit, and nothing covers a place`, async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.setViewportSize({ width, height })
        await openVenue(page, size)
        await suggest(page).click()
        await expect(marker(page, 3)).toBeVisible()
        const panelBox = (await page.locator('.sheet').boundingBox())!
        expect(panelBox).toMatchObject({ x: width - 520, width: 520 })
        for (const n of [1, 2, 3]) {
          const box = (await card(page, n).boundingBox())!
          expect(box.width).toBe(488)
          expect(Math.abs(box.height - cardHeight)).toBeLessThan(1)
          await expect(card(page, n)).toBeInViewport({ ratio: 1 })
          const button = (await card(page, n).getByRole('button').boundingBox())!
          expect(button).toMatchObject({ width: 200, height: 44 })
        }
        const free = await page.evaluate(() => {
          const boxes = (selector: string) =>
            [...document.querySelectorAll(selector)].map((e) => e.getBoundingClientRect())
          const covers = [...boxes('.pill'), ...boxes('.header > *'), ...boxes('.sheet')]
          return boxes('.marks circle.amber').map(
            ({ x, y, width, height }) =>
              !covers.some(
                (box) =>
                  x < box.right && x + width > box.left && y < box.bottom && y + height > box.top,
              ),
          )
        })
        expect(free).toEqual([true, true, true])
        for (const title of await card(page, 2).locator('xpath=..').locator('h3').all()) {
          expect(await title.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
        }
        for (const selector of ['.zoom', '.legend', '.key', '.venue .layer > .card', '.actions']) {
          await expect(page.locator(selector).filter({ visible: true })).toHaveCount(0)
        }
      })
    }
  }

  test('pointer and focus light the same place, and the whole card selects', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 800 })
    await openVenue(page, 2)
    await suggest(page).focus()
    await page.keyboard.press('Enter')
    await expect(marker(page, 1)).toHaveAttribute('aria-current', 'true')
    await expect(card(page, 1)).toHaveClass(/active/)
    await glide(page)

    await card(page, 3).hover()
    await expect(marker(page, 3)).toHaveAttribute('aria-current', 'true')
    await marker(page, 2).hover()
    await expect(card(page, 2)).toHaveClass(/active/)
    await card(page, 1).getByRole('button').focus()
    await expect(marker(page, 1)).toHaveAttribute('aria-current', 'true')
    await marker(page, 3).focus()
    await expect(card(page, 3)).toHaveClass(/active/)

    // A label only lights its card. Each card has one control, and its area is the whole card.
    await marker(page, 3).click()
    await expect(sheet(page)).toBeVisible()
    await expect(card(page, 3).getByRole('button')).toHaveCount(1)
    await expect(card(page, 3).getByRole('button')).toHaveText(/^Sol Yan'ı seç/)
    const { x, y, width, height } = await boxOf(card(page, 3))
    for (const [a, b] of [
      [0.02, 0.5],
      [0.3, 0.9],
      [0.6, 0.1],
      [0.98, 0.5],
    ] as const) {
      const cursor = await page.evaluate(
        ([left, top]) => getComputedStyle(document.elementFromPoint(left, top)!).cursor,
        [x + width * a, y + height * b] as const,
      )
      expect(cursor).toBe('pointer')
    }
    // Hover shows on the card.
    await card(page, 1).getByRole('button').hover()
    const colour = (n: number) =>
      card(page, n).evaluate((element) => getComputedStyle(element).backgroundColor)
    await expect.poll(async () => (await colour(1)) === (await colour(2))).toBe(false)
    // A real press takes a moment, on the view and not on the button.
    await page.mouse.move(x + 60, y + 90)
    await page.mouse.down()
    await glide(page)
    await page.mouse.up()
    await expect(title(page)).toHaveText('Sol Yan, sıra 1, koltuk 10–11')

    // The current place is one of the three: active first, with its frame and its own button.
    await suggest(page).click()
    await expect(marker(page, 3)).toHaveAttribute('aria-current', 'true')
    await expect(card(page, 3)).toContainText('Şu anki seçimin')
    await expect(card(page, 3).getByRole('button')).toHaveText(/^Bununla kal/)
    await expect(card(page, 1).getByRole('button')).toHaveText(/^C Blok'a geç/)
    await card(page, 1).hover()
    await expect(card(page, 1)).toHaveClass(/active/)
    await expect(card(page, 3)).toHaveClass(/chosen/)

    // The card of the current place keeps it, as its button does.
    await card(page, 3).click({ position: { x: 60, y: 90 } })
    await expect(sheet(page)).toHaveCount(0)
    await expect(title(page)).toHaveText('Sol Yan, sıra 1, koltuk 10–11')

    // By keyboard the one button does it.
    await suggest(page).click()
    await card(page, 1).getByRole('button').focus()
    await page.keyboard.press('Enter')
    await expect(title(page)).toHaveText('C Blok, sıra 8, koltuk 11–12')
  })

  test('on a phone only the button of a card selects', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 675 })
    await openVenue(page, 2)
    await suggest(page).click()
    await card(page, 1).locator('h3').click()
    await card(page, 1).locator('.preview').click()
    await expect(sheet(page)).toBeVisible()
    await card(page, 1).getByRole('button').click()
    await expect(sheet(page)).toHaveCount(0)
  })

  for (const [width, height] of [
    [1440, 800],
    [390, 675],
  ] as const) {
    test(`"Bana öner" stands out on the map, ${width} px`, async ({ page }) => {
      const [blue, white, dark] = ['rgb(2, 77, 223)', 'rgb(255, 255, 255)', 'rgb(11, 16, 32)']
      await page.setViewportSize({ width, height })
      await openVenue(page, 2)
      await enterSection(page, 'C')
      const overview = page.locator('.actions').getByRole('button', { name: 'Tüm mekân' })
      const glass = await overview.evaluate((e) => getComputedStyle(e).backgroundColor)
      expect(glass).toBe('rgba(12, 19, 40, 0.92)')
      await expect(suggest(page)).toHaveCSS('background-color', blue)
      await expect(suggest(page)).toHaveCSS('color', white)
      await expect(suggest(page).locator('svg')).toBeVisible()
      expect((await boxOf(suggest(page))).height).toBe((await boxOf(overview)).height)

      // With a seat the only blue button is "devam et".
      await choose(page, 'Blok', 'D Blok')
      await expect(suggest(page)).toHaveCSS('background-color', white)
      await expect(suggest(page)).toHaveCSS('color', dark)
      await expect(overview).toHaveCSS('background-color', glass)
      await expect(proceedButton(page)).toHaveCSS('background-color', blue)
    })
  }

  test('the selectors and the group size stay in use', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await openVenue(page, 2)
    await suggest(page).click()
    await expect(sheet(page)).toHaveAttribute('aria-modal', 'false')
    await expect(card(page, 1)).toContainText('C Blok, sıra 8, koltuk 11–12')

    // By keyboard: the panel stays, with the places for the new size.
    const more = page.getByRole('button', { name: 'Bir kişi artır' })
    await more.focus()
    for (let i = 0; i < 3; i++) await page.keyboard.press('Enter')
    await expect(card(page, 1)).toContainText('D Blok, sıra 7, koltuk 2–6')
    await expect(sheet(page)).toBeVisible()
    await expect(more).toBeFocused()
    await tab(page)
    await expect(sheet(page).locator(':focus')).toHaveCount(1)
    // Tab leaves the panel again.
    await page.keyboard.press(
      page.context().browser()!.browserType().name() === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab',
    )
    await expect(more).toBeFocused()

    await chooseByKeyboard(page, 'D Blok')
    await expect(sheet(page)).toHaveCount(0)
    await expect(panel(page)).toBeVisible()
    await expectSection(page, 'D Blok')
    await expect(menu(page, 'Blok')).toBeFocused()

    // The current row again also closes it.
    await suggest(page).click()
    const row = (await menu(page, 'Sıra').innerText()).trim()
    await choose(page, 'Sıra', row)
    await expect(sheet(page)).toHaveCount(0)
  })

  test('a new group size changes the cards without a message over the map', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await openVenue(page, 2)
    await choose(page, 'Blok', 'C Blok')
    await suggest(page).click()
    const changed = page.getByTestId('suggestions-changed')
    await expect(changed).toBeEmpty()
    const before = await card(page, 1).innerText()

    // From 2 to 8: the place is refitted, and somewhere moved.
    for (let size = 3; size <= 8; size++) {
      await page.getByRole('button', { name: 'Bir kişi artır' }).click()
      await expect(changed).toHaveText(`Öneriler ${size} kişi için yenilendi`)
      await expect(toast(page)).toBeEmpty()
    }
    await expect(changed).toHaveRole('status')
    await expect(card(page, 1)).not.toHaveText(before)
    await expect(sheet(page)).toBeVisible()

    // Without the suggestions the message is there as before.
    await sheet(page).getByRole('button', { name: 'Önerileri kapat' }).click()
    await expect(toast(page)).toBeEmpty()
    await page.getByRole('button', { name: 'Bir kişi azalt' }).click()
    await expect(toast(page)).toContainText('7 kişilik yerin')
  })

  test('closing gives back the panel, the camera and the focus', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 800 })
    await openVenue(page)
    await choose(page, 'Blok', 'D Blok')
    await choose(page, 'Sıra', 'Sıra 7')
    // Closer by hand than the steps of the buttons.
    await page.mouse.move(300, 450)
    await page.mouse.wheel(0, -120)
    await glide(page)
    await suggest(page).focus()
    await page.mouse.move(5, 5)
    const mapOnly = { clip: { x: 0, y: 200, width: 560, height: 420 } }
    const before = await page.screenshot(mapOnly)
    const box = await panel(page).boundingBox()
    await page.keyboard.press('Enter')
    await expect(panel(page)).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(suggest(page)).toBeFocused()
    expect(await panel(page).boundingBox()).toEqual(box)
    await expect.poll(async () => before.equals(await page.screenshot(mapOnly))).toBe(true)
  })

  test('the phone layout below 880 px', async ({ page }) => {
    await page.setViewportSize({ width: 880, height: 720 })
    await openVenue(page, 2)
    await suggest(page).click()
    await expect(marker(page, 3)).toBeVisible()
    expect(await boxOf(page.locator('.sheet'))).toMatchObject({ x: 480, width: 400 })
    await page.setViewportSize({ width: 879, height: 720 })
    await expect(page.locator('.header')).toBeHidden()
    expect(await boxOf(page.locator('.sheet'))).toMatchObject({ x: 0, width: 879 })
    await expect(marker(page, 3)).toBeVisible()
    await suggestion(page, 'En iyi görüş').click()
    await expect(title(page)).toHaveText('C Blok, sıra 8, koltuk 11–12')
  })
})

// v1.2, session 4 (ADR-19).
for (const viewport of [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
]) {
  test.describe(`prices in an open section, ${viewport.width} px`, () => {
    test.use({ viewport, hasTouch: true })
    const price = (page: Page) => page.locator('p.price')

    test('the section shows its price and its restricted price until a seat does', async ({
      page,
    }) => {
      await openVenue(page)
      await expect(price(page)).toHaveCount(0)
      await enterSection(page, 'D')
      await expect(price(page).locator('span')).toHaveText([
        'Kişi başı 2.450 ₺',
        "Kısıtlı 1.950 ₺'den",
      ])
      expect(await price(page).evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
      const line = (await price(page).boundingBox())!
      const legend = (await page.locator('.legend').boundingBox())!
      expect(line.y + line.height).toBeLessThanOrEqual(legend.y)

      await choose(page, 'Blok', 'G Blok') // selects a seat, and the panel has the price
      await expect(panel(page)).toBeVisible()
      await expect(price(page)).toHaveCount(0)
    })

    test('a sold-out section says so', async ({ page }) => {
      await openVenue(page)
      await glide(page)
      const b = PHONE_B[viewport.width as keyof typeof PHONE_B]
      await page.touchscreen.tap(b.x, b.y)
      await expect(price(page)).toHaveText('Tükendi')
    })

    test('the hint of the standing area is under it, above the price', async ({ page }) => {
      await openVenue(page)
      await choose(page, 'Blok', 'Ayakta alan')
      await expect(price(page)).toHaveText('Kişi başı 1.650 ₺')
      await expect(toast(page)).toContainText('dokun')
      const hint = (await toast(page).locator('.toast').boundingBox())!
      const line = (await price(page).boundingBox())!
      expect(hint.y).toBeGreaterThan(viewport.height * 0.6)
      expect(hint.y + hint.height).toBeLessThanOrEqual(line.y)
    })

    test('"Tüm mekân" brings the overview back and keeps the focus', async ({ page }) => {
      await openVenue(page)
      await enterSection(page, 'D')
      const overview = page.locator('.actions').getByRole('button', { name: 'Tüm mekân' })
      await overview.focus()
      await page.keyboard.press('Enter')
      await expectSection(page, null)
      await expect(menu(page, 'Blok')).toBeFocused()
    })
  })
}

// v1.2, session 5 (ADR-19).
for (const viewport of [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
]) {
  test.describe(`zoom buttons and taps, ${viewport.width} px`, () => {
    test.use({
      viewport,
      hasTouch: true,
      isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
    })
    const zoomIn = (page: Page) => page.getByRole('button', { name: 'Yakınlaştır' })
    const zoomOut = (page: Page) => page.getByRole('button', { name: 'Uzaklaştır' })
    const pageScale = (page: Page) => page.evaluate(() => window.visualViewport!.scale)

    test('+ and − step through the zoom, by finger and keyboard', async ({ page }) => {
      await openVenue(page)
      await expect(zoomOut(page)).toHaveAttribute('aria-disabled', 'true')
      const box = (await zoomIn(page).boundingBox())!
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
      for (let i = 0; i < 3; i++) {
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
      }
      await expect(zoomIn(page)).toHaveAttribute('aria-disabled', 'true')
      await expect(zoomOut(page)).toHaveAttribute('aria-disabled', 'false')
      await expectSection(page, null)
      expect(await pageScale(page)).toBe(1)

      await zoomOut(page).focus()
      for (let i = 0; i < 3; i++) await page.keyboard.press('Enter')
      await expect(zoomOut(page)).toHaveAttribute('aria-disabled', 'true')
      await expect(zoomOut(page)).toBeFocused()
    })

    test('− at the lowest step closes the section', async ({ page }) => {
      await openVenue(page)
      await enterSection(page, 'D')
      await zoomOut(page).tap()
      await expectSection(page, 'D Blok')
      await zoomOut(page).tap()
      await expectSection(page, null)
      await expect(zoomOut(page)).toHaveAttribute('aria-disabled', 'true')
    })

    test('the buttons cover no other control', async ({ page }) => {
      await openVenue(page)
      const covered = () =>
        page.evaluate(() => {
          const zoom = document.querySelector('.zoom')!.getBoundingClientRect()
          const others = '.header > *, .actions > *, .key, .price, .legend, .toast, .bottom-sheet'
          return [...document.querySelectorAll(others)]
            .filter((element) => {
              const box = element.getBoundingClientRect()
              return (
                box.left < zoom.right &&
                zoom.left < box.right &&
                box.top < zoom.bottom &&
                zoom.top < box.bottom
              )
            })
            .map((element) => element.className)
        })
      expect(await covered()).toEqual([])
      await choose(page, 'Blok', 'Ayakta alan')
      await expect(toast(page)).toContainText('dokun')
      expect(await covered()).toEqual([])
      await page.locator('.actions').getByRole('button', { name: 'Tüm mekân' }).click()
      await enterSection(page, 'D')
      await expect(page.locator('.legend')).toBeVisible()
      expect(await covered()).toEqual([])
      await choose(page, 'Blok', 'G Blok')
      await expect(panel(page)).toBeVisible()
      await glide(page)
      expect(await covered()).toEqual([])
    })

    test('a tap on a sold seat or between two rows selects a place', async ({ page }) => {
      await openVenue(page, 2)
      await seatsOfD(page)
      // The focused cell lies on its seat, so its box says where the seat is.
      const isSold = async () =>
        (await focused(page).getAttribute('aria-label'))!.endsWith(', Dolu')
      for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown')
      await expect(async () => {
        await page.keyboard.press('ArrowRight')
        expect(await isSold()).toBe(true)
      }).toPass({ intervals: [0] })
      await glide(page)
      const middleOf = async () => {
        const box = (await focused(page).boundingBox())!
        return [box.x + box.width / 2, box.y + box.height / 2] as const
      }
      const sold = await middleOf()
      await page.keyboard.press('ArrowDown')
      await glide(page)
      const behind = await middleOf()

      await page.touchscreen.tap(...sold)
      await expect(title(page)).toHaveText(/^D Blok, sıra \d+, koltuk \d+–\d+$/)
      await expect(toast(page)).toBeEmpty()

      // The same camera again, without a seat. Esc would keep the seat, and with it the sheet.
      await page.evaluate(() => sessionStorage.clear())
      await openVenue(page, 2)
      await enterSection(page, 'D')
      await page.touchscreen.tap((sold[0] + behind[0]) / 2, (sold[1] + behind[1]) / 2)
      await expect(title(page)).toHaveText(/^D Blok, sıra \d+, koltuk \d+–\d+$/)
      expect(await pageScale(page)).toBe(1)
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

  test('three quick taps move exactly three rows, without zooming the page', async ({ page }) => {
    await openVenue(page, 1)
    await choose(page, 'Blok', 'D Blok')
    await choose(page, 'Sıra', 'Sıra 2')
    await expect(title(page)).toContainText('D Blok, sıra 2,')

    const back = panel(page).getByRole('button', { name: 'Arkaya, bir sıra' })
    await expect(back).toHaveCSS('touch-action', 'manipulation')
    await glide(page) // the sheet has slid in
    // Fixed points, as a thumb taps: a button that moved between taps would be missed.
    const box = (await back.boundingBox())!
    expect(box).toMatchObject({ width: 44, height: 44 })
    for (let i = 0; i < 3; i++) {
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    }

    await expect(title(page)).toContainText('D Blok, sıra 5,')
    await glide(page)
    await expect(title(page)).toContainText('D Blok, sıra 5,')
    expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1)
  })
})

// v1.2, session 7 (ADR-19).
for (const viewport of [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
]) {
  test.describe(`swipe to the next seat, ${viewport.width} px`, () => {
    test.use({
      viewport,
      hasTouch: true,
      isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
    })

    const view = (page: Page) => panel(page).locator('.preview canvas')
    const viewImage = (page: Page) =>
      view(page).evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())
    async function select(page: Page, seat = '3') {
      await openVenue(page, 1)
      await choose(page, 'Blok', 'D Blok')
      await choose(page, 'Sıra', 'Sıra 7')
      await choose(page, 'Koltuk', seat)
      await expect(title(page)).toHaveText(`D Blok, sıra 7, koltuk ${seat}`)
      await glide(page)
    }
    async function press(page: Page) {
      const box = (await view(page).boundingBox())!
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
      await page.mouse.move(x, y)
      await page.mouse.down()
      return { x, y, width: box.width }
    }

    test('three quick swipes move exactly three seats', async ({ page }) => {
      await select(page)
      await expect(view(page)).toHaveCSS('touch-action', 'pan-y pinch-zoom')
      for (let i = 0; i < 3; i++) {
        const { x, y, width } = await press(page)
        await page.mouse.move(x - width * 0.3, y, { steps: 3 })
        await page.mouse.up()
      }
      await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 6')
      await glide(page)
      await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 6')
      await expect(place(page)).toContainText('koltuk 6')
    })

    test('the view follows the finger, and a short swipe returns', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await select(page)
      const { x, y, width } = await press(page)
      await page.mouse.move(x - width * 0.18, y, { steps: 3 })
      await page.waitForTimeout(200) // eslint-disable-line playwright/no-wait-for-timeout
      const held = await viewImage(page)
      await page.mouse.move(x - width * 0.12, y)
      await expect.poll(() => viewImage(page)).not.toBe(held)
      await page.waitForTimeout(200) // eslint-disable-line playwright/no-wait-for-timeout
      await page.mouse.up()
      await glide(page)
      await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 3')
    })

    test('reduced motion jumps to the new seat on release', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await select(page)
      const before = await viewImage(page)
      const { x, y, width } = await press(page)
      await page.mouse.move(x - width * 0.5, y, { steps: 3 })
      await page.waitForTimeout(100) // eslint-disable-line playwright/no-wait-for-timeout
      expect(await viewImage(page)).toBe(before)
      await page.mouse.up()
      await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 4')
      await expect.poll(() => viewImage(page)).not.toBe(before)
      const after = await viewImage(page)
      await glide(page)
      expect(await viewImage(page)).toBe(after)
    })

    test('only ↑ ↓ are on the view, and the hint is under it', async ({ page }) => {
      await select(page)
      await expect(panel(page).locator('.steps button')).toHaveCount(2)
      const hint = panel(page).getByText('Yan koltuk için görüntüyü kaydır')
      await expect(hint).toBeInViewport({ ratio: 1 })
      const box = (await hint.boundingBox())!
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height - 90)

      // The standing area: the names of the steps have no metres.
      await page.keyboard.press('Escape')
      await choose(page, 'Blok', 'Ayakta alan')
      await page.getByRole('button', { name: /^Ayakta alan, 1 kişi/ }).press('Enter')
      await expect(panel(page).getByRole('button', { name: 'Arkaya', exact: true })).toBeInViewport(
        { ratio: 1 },
      )
      await expect(hint).toHaveCount(0)
    })

    test('by finger: a swipe steps, a drag up scrolls the full sheet, a pinch zooms', async ({
      page,
      browserName,
    }) => {
      // eslint-disable-next-line playwright/no-skipped-test
      test.skip(browserName !== 'chromium', 'touch events come from the Chrome protocol')
      await select(page)
      const client = await page.context().newCDPSession(page)
      const touch = (
        type: 'touchStart' | 'touchMove' | 'touchEnd',
        ...points: [number, number][]
      ) =>
        client.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: points.map(([x, y], id) => ({ x, y, id })),
        })
      const middle = async () => {
        const box = (await view(page).boundingBox())!
        return [box.x + box.width / 2, box.y + box.height / 2] as const
      }

      let [x, y] = await middle()
      await touch('touchStart', [x, y])
      for (let i = 1; i <= 6; i++) await touch('touchMove', [x - i * 20, y])
      await touch('touchEnd')
      await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 4')

      // A low window, so that the full sheet has something to scroll.
      await page.setViewportSize({ width: viewport.width, height: 568 })
      await showDetails(page)
      await glide(page)
      ;[x, y] = await middle()
      const scroller = panel(page).locator('.content')
      await touch('touchStart', [x, y])
      for (let i = 1; i <= 6; i++) await touch('touchMove', [x, y - i * 15])
      await touch('touchEnd')
      await expect.poll(() => scroller.evaluate((e) => e.scrollTop)).toBeGreaterThan(20)
      await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 4')

      await scroller.evaluate((e) => e.scrollTo(0, 0))
      await glide(page)
      ;[x, y] = await middle()
      await touch('touchStart', [x - 20, y], [x + 20, y])
      for (let i = 1; i <= 6; i++) {
        await touch('touchMove', [x - 20 - i * 10, y], [x + 20 + i * 10, y])
      }
      await touch('touchEnd')
      await expect
        .poll(() => page.evaluate(() => window.visualViewport!.scale))
        .toBeGreaterThan(1.2)
      await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 4')
    })
  })
}

// v1.2, session 2 (ADR-19).
for (const viewport of [DESKTOP, { width: 390, height: 844 }]) {
  test.describe(`Back closes one layer, ${viewport.width} px`, () => {
    test.use({ viewport, hasTouch: viewport.width < 760 })

    const suggest = (page: Page) => page.getByRole('button', { name: 'Bana öner' })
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
      await suggestion(page, 'Dengeli').click()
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
      await expectOverview(page, 'H Blok')
      await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
      await expect(page).toHaveURL('/mekan')

      await page.goForward()
      await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
      await page.goForward()
      await expect(sheet(page)).toBeVisible()
      await page.goForward()
      await expect(compare(page)).toBeVisible()

      for (let i = 0; i < 3; i++) await page.goBack()
      await expectOverview(page, 'H Blok')
      await page.goBack()
      await expect(page).toHaveURL('/')
    })

    test('a reload keeps the open layers', async ({ page }) => {
      await openH(page)
      await openCompare(page)
      await page.reload()
      await expect(compare(page).locator('.column, .card')).toHaveCount(3)
      await page.goBack()
      await expect(compare(page)).toHaveCount(0)
      await expect(sheet(page)).toBeVisible()
      await page.goBack()
      await expect(sheet(page)).toHaveCount(0)
      await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
      await page.goBack()
      await expectOverview(page, 'H Blok')
      await expect(page).toHaveURL('/mekan')
    })

    test('the summary goes back to the open section', async ({ page }) => {
      await openH(page)
      await proceedButton(page).click()
      await expect(page).toHaveURL('/ozet')
      await page.goBack()
      await expect(page).toHaveURL('/mekan')
      await expect(title(page)).toHaveText('H Blok, sıra 11, koltuk 11–13')
      await page.goBack()
      await expectOverview(page, 'H Blok')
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

      // The section, opened with Blok ▾.
      await page.goBack()
      await expectOverview(page, 'H Blok')
      for (const close of Object.values(ways(page))) {
        await choose(page, 'Blok', 'H Blok')
        await expect.poll(() => position(page)).toBe(open)
        await panel(page).focus()
        await close()
        await expectOverview(page, 'H Blok')
        await expect(menu(page, 'Blok')).toBeFocused()
        await expect.poll(() => position(page)).toBe(open - 1)
      }
    })
  })
}

// v1.2, session 3: the top bar on a phone.
for (const width of [390, 320]) {
  test.describe(`selectors, ${width} px`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: true })

    const header = (page: Page) => page.locator('.header')

    test('reach D7 3–5 with the selectors alone', async ({ page }) => {
      await openVenue(page)
      await expect(menu(page, 'Sıra')).toHaveCount(0)
      await choose(page, 'Blok', 'D Blok')
      await expectSection(page, 'D Blok')
      await expect(title(page)).toContainText('D Blok, sıra ')
      await expect(menu(page, 'Blok')).toBeFocused()
      await choose(page, 'Sıra', 'Sıra 7')
      await expect(title(page)).toContainText('D Blok, sıra 7')
      await choose(page, 'Koltuk', '3–5')
      await expect(title(page)).toHaveText('D Blok, sıra 7, koltuk 3–5')
      await expect(place(page)).toContainText('D Blok, sıra 7, koltuk 3–5')
      await expect(menu(page, 'Sıra')).toHaveText('Sıra 7')
      await expect(menu(page, 'Koltuk')).toHaveText('3–5')

      // The steps of the panel move the selectors too.
      await panel(page).getByRole('button', { name: 'Öne, bir sıra' }).click()
      await expect(title(page)).toContainText('D Blok, sıra 6,')
      await expect(menu(page, 'Sıra')).toHaveText('Sıra 6')
    })

    test('the people chip changes the size and keeps the place', async ({ page }) => {
      await openVenue(page)
      await choose(page, 'Blok', 'D Blok')
      await choose(page, 'Sıra', 'Sıra 7')
      await choose(page, 'Koltuk', '3–5')
      await choose(page, 'Kişi sayısı', '2 kişi')
      await expect(menu(page, 'Kişi sayısı')).toHaveText('2 kişi')
      await expect(toast(page)).toContainText('2 kişilik yerin: D Blok, sıra 7')
      const seats = await menu(page, 'Koltuk').innerText()
      await expect(title(page)).toHaveText(`D Blok, sıra 7, koltuk ${seats.trim()}`)
    })

    test('the bar is one line and fits, with its lists', async ({ page }) => {
      await openVenue(page, 8)
      const fits = async (state: string) => {
        const parts = await header(page)
          .locator('.back, .trigger, [role=listbox]')
          .evaluateAll((all) =>
            all.map((e) => {
              const { left, right, top, height } = e.getBoundingClientRect()
              const cut = e.scrollWidth - e.clientWidth
              return { left, right, top, height, cut, list: e.role === 'listbox' }
            }),
          )
        for (const part of parts) {
          expect(part.left, state).toBeGreaterThanOrEqual(0)
          expect(part.right, state).toBeLessThanOrEqual(width)
          expect(part.cut, state).toBeLessThanOrEqual(0)
          expect(part.height, state).toBeGreaterThanOrEqual(44)
        }
        const line = parts.filter(({ list }) => !list)
        expect(new Set(line.map(({ top }) => Math.round(top))).size, state).toBe(1)
        for (let i = 1; i < line.length; i++) {
          expect(line[i]!.left, state).toBeGreaterThanOrEqual(line[i - 1]!.right - 0.5)
        }
      }
      await fits('overview')
      for (const section of ['Sağ Yan', 'H Blok', 'Ayakta alan']) {
        await choose(page, 'Blok', section)
        await expectSection(page, section)
        await fits(section)
        for (const list of await header(page).locator('.trigger').all()) {
          await list.click()
          await expect(page.getByRole('listbox')).toBeVisible()
          await fits(`${section}, list`)
          await page.keyboard.press('Escape')
        }
      }
      await expect(menu(page, 'Sıra')).toHaveCount(0)
    })

    test('Esc closes an open list before the section', async ({ page }) => {
      await openVenue(page)
      await choose(page, 'Blok', 'H Blok')
      await menu(page, 'Sıra').focus()
      await page.keyboard.press('Enter')
      await expect(focused(page)).toHaveRole('option')
      // Over the panel.
      await expect(focused(page)).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Escape')
      await expect(page.getByRole('listbox')).toHaveCount(0)
      await expect(menu(page, 'Sıra')).toBeFocused()
      await expect(page.getByRole('button', { name: 'Tüm mekân' }).first()).toBeVisible()
      await page.keyboard.press('Escape')
      await expectOverview(page, 'H Blok')
      await expect(menu(page, 'Sıra')).toBeFocused()

      // Back takes an open list along with its section.
      await choose(page, 'Blok', 'G Blok')
      await menu(page, 'Koltuk').click()
      await expect(focused(page)).toHaveRole('option')
      await page.goBack()
      await expectOverview(page, 'G Blok')
      await expect(page.getByRole('listbox')).toHaveCount(0)
      await expect(menu(page, 'Koltuk')).toBeFocused()
    })

    test('the sold-out section is listed and cannot be chosen', async ({ page }) => {
      await openVenue(page)
      await menu(page, 'Blok').click()
      const sold = page.getByRole('option', { name: /^B Blok/ })
      await expect(sold).toContainText('Tükendi')
      await expect(sold).toHaveAttribute('aria-disabled', 'true')
      await sold.dispatchEvent('click')
      await expect(page.getByRole('listbox')).toBeVisible()
      await expectSection(page, null)
    })

    test('a section opened beside the seat has no seat of another one', async ({ page }) => {
      await openVenue(page)
      await choose(page, 'Blok', 'D Blok')
      await expect(panel(page)).toBeVisible()
      await enterSection(page, 'C')
      await expectSection(page, 'C Blok')
      await expect(page.locator('.bottom-sheet')).toHaveCount(0)
      await expect(menu(page, 'Sıra')).toHaveCount(0)
    })
  })
}

// v1.2, session 6 (ADR-19).
for (const viewport of [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
]) {
  test.describe(`the seat sheet, ${viewport.width} px`, () => {
    test.use({
      viewport,
      hasTouch: true,
      isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
    })
    const SMALL = 166
    const HALF = Math.min(416, Math.round(viewport.height * 0.62))
    const FULL = viewport.height - 96

    const body = (page: Page) => panel(page).locator('.body')
    /** How much of the sheet shows, once it is at rest. */
    const expectHeight = (page: Page, height: number) =>
      expect
        .poll(async () => Math.round(viewport.height - (await body(page).boundingBox())!.y))
        .toBe(height)
    /** The map as it is drawn now. */
    const mapImage = (page: Page) =>
      page.locator('.map canvas').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())

    async function select(page: Page) {
      await openVenue(page)
      await choose(page, 'Blok', 'D Blok')
      await glide(page) // the sheet has slid in
      await expectHeight(page, HALF)
    }
    /** Drags the handle and stops before the release, so that it is no flick. */
    async function drag(page: Page, up: number) {
      const box = (await handle(page).boundingBox())!
      const [x, y] = [box.x + box.width / 2, box.y + 20]
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, y - up, { steps: 6 })
      await page.waitForTimeout(150) // eslint-disable-line playwright/no-wait-for-timeout
      await page.mouse.up()
    }

    test('tap, keyboard and drag on the handle, with the price row in its place', async ({
      page,
    }) => {
      await select(page)
      await expect(handle(page)).toHaveCSS('touch-action', 'pan-x pinch-zoom')
      const row = panel(page).locator('.price-row')
      const before = (await row.boundingBox())!
      expect(before).toMatchObject({ height: 90, y: viewport.height - 90 })
      const rests = async (height: number) => {
        await expectHeight(page, height)
        expect(await row.boundingBox()).toEqual(before)
        await expect(proceedButton(page)).toBeInViewport({ ratio: 1 })
      }

      await handle(page).tap()
      await rests(FULL)
      await handle(page).tap()
      await rests(HALF)

      await handle(page).focus()
      const place = await title(page).innerText()
      await page.keyboard.press('ArrowDown')
      await rests(SMALL)
      await page.keyboard.press('Enter')
      await rests(HALF)
      await page.keyboard.press('ArrowUp')
      await rests(FULL)
      await expect(handle(page)).toBeFocused()
      await expect(title(page)).toHaveText(place) // the arrows did not move the group

      await drag(page, -(FULL - HALF) + 20)
      await rests(HALF)
      await drag(page, -(HALF - SMALL) - 60) // past the end
      await rests(SMALL)
      await drag(page, 40)
      await rests(SMALL)
      await drag(page, FULL - SMALL - 10)
      await rests(FULL)
    })

    test('only the full sheet has the details', async ({ page }) => {
      await select(page)
      const step = panel(page).getByRole('button', { name: 'Öne, bir sıra' })
      const more = ['Detaylar', 'Çizim', 'Başka yerlerle karşılaştır'].map((name) =>
        panel(page).getByRole('button', { name }),
      )
      await expect(step).toBeInViewport({ ratio: 1 })
      const hidden = panel(page).locator('.more')
      const actions = page.locator('.actions')
      // Playwright's roles do not know "inert".
      await expect(hidden).toHaveJSProperty('inert', true)
      await expect(actions).toHaveJSProperty('inert', false)
      // It starts behind the price row.
      expect((await hidden.boundingBox())!.y).toBeGreaterThanOrEqual(viewport.height - 90)

      await showDetails(page)
      await expectHeight(page, FULL)
      for (const button of more) {
        await button.scrollIntoViewIfNeeded()
        await expect(button).toBeInViewport({ ratio: 1 })
      }
      await expect(panel(page)).toContainText('Hizmet bedeli')
      // What it covers cannot have the focus.
      await expect(hidden).toHaveJSProperty('inert', false)
      await expect(actions).toHaveJSProperty('inert', true)
      await expect(page.locator('.map')).toHaveJSProperty('inert', true)

      await handle(page).press('ArrowDown')
      await handle(page).press('ArrowDown')
      await expectHeight(page, SMALL)
      await expect(panel(page).locator('.preview')).toHaveJSProperty('inert', true)
      await expect(actions).toHaveJSProperty('inert', false)
      await expect(page.getByRole('button', { name: 'Bana öner' })).toBeInViewport({ ratio: 1 })
    })

    test('the map pans above the sheet, and stays when the full one opens', async ({ page }) => {
      await select(page)
      await glide(page)
      const before = await mapImage(page)
      const [x, y] = [viewport.width / 2, 120]
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + 60, y + 10, { steps: 4 })
      await page.mouse.up()
      await expect.poll(() => mapImage(page)).not.toBe(before)
      await expectHeight(page, HALF)

      const panned = await mapImage(page)
      await handle(page).tap()
      await expectHeight(page, FULL)
      await glide(page)
      expect(await mapImage(page)).toBe(panned)
    })

    test('the next selection and a reload keep the height', async ({ page }) => {
      await select(page)
      await handle(page).press('ArrowDown')
      await expectHeight(page, SMALL)
      await page.keyboard.press('Escape')
      await expectOverview(page, 'D Blok')
      await choose(page, 'Blok', 'H Blok')
      await expectHeight(page, SMALL)
      await page.reload()
      await expect(title(page)).toContainText('H Blok')
      await expectHeight(page, SMALL)
    })

    test('reduced motion jumps to the height', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await select(page)
      await handle(page).press('ArrowUp')
      await expect(handle(page)).toHaveAccessibleName('Paneli küçült')
      expect(await body(page).evaluate((e) => e.getAnimations().length)).toBe(0)
      expect(Math.round((await body(page).boundingBox())!.y)).toBe(96)
    })
  })
}

// The phone screens of ADR-19 fit between the bars of a browser, and only the views give way.
for (const [width, height] of [
  [390, 675],
  [375, 600],
  [320, 568],
] as const) {
  test.describe(`suggestions, Compare and the ticket at ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true })

    /** The parts of a selector that are wider or higher than their box. */
    const overflowing = (page: Page, selector: string) =>
      page
        .locator(selector)
        .evaluateAll((all) =>
          all
            .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
            .map((e) => `${e.className}: ${e.textContent}`),
        )

    for (const size of [1, 2, 5, 8]) {
      test(`for ${size}`, async ({ page }) => {
        await openVenue(page, size)
        await page.getByRole('button', { name: 'Bana öner' }).click()
        const labels = sheet(page).getByRole('button', { name: /^Öneri \d/ })
        await expect(labels).toHaveCount(3)
        // Apart from each other, under the title and above the cards.
        const top = (await page.locator('.sheet').boundingBox())!.y
        const boxes = await labels
          .locator('.pill')
          .evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))
        boxes.forEach((box, i) => {
          expect(box.left).toBeGreaterThanOrEqual(0)
          expect(box.right).toBeLessThanOrEqual(width)
          expect(box.top).toBeGreaterThanOrEqual(32 + 56)
          expect(box.bottom).toBeLessThanOrEqual(top)
          for (const other of boxes.slice(i + 1)) {
            const apart =
              box.right < other.left ||
              other.right < box.left ||
              Math.abs(box.top - other.top) >= 44
            expect(apart).toBe(true)
          }
        })
        await expect(suggestion(page, 'En iyi görüş')).toBeInViewport({ ratio: 1 })

        await sheet(page).getByRole('button', { name: 'Karşılaştır' }).click()
        const cards = compare(page).locator('.card')
        await expect(cards).toHaveCount(3)
        await glide(page) // past the slide-in
        for (const button of await cards.getByRole('button').all()) {
          await expect(button).toBeInViewport({ ratio: 1 })
        }
        expect(await overflowing(page, '.compare, .cards, .title, .lines')).toEqual([])
        // A label on a view is never cut off by its card.
        const cut = await cards.locator('.top-left, .bottom-right').evaluateAll((all) =>
          all
            .filter((e) => {
              const [tag, view] = [e, e.parentElement!].map((x) => x.getBoundingClientRect())
              return tag!.left < view!.left || tag!.right > view!.right
            })
            .map((e) => e.textContent),
        )
        expect(cut).toEqual([])
        for (const line of await cards.locator('.lines li').all()) {
          expect((await line.boundingBox())!.height).toBeLessThan(22)
          await expect(line).toHaveCSS('color', 'rgb(10, 20, 51)') // only the bars have a colour
        }

        await cards.nth(2).getByRole('button').click()
        await proceedButton(page).click()
        await page.getByRole('button', { name: 'Demoyu tamamla' }).click()
        const ticket = page.getByRole('article', { name: 'Demo bilet' })
        await expect(page.getByRole('button', { name: 'Baştan başla' })).toBeInViewport({
          ratio: 1,
        })
        await expect(ticket).toBeInViewport({ ratio: 0.99 })
        expect((await ticket.boundingBox())!.height).toBeCloseTo(196)
        expect(await overflowing(page, '.pass, .pass .body, .pass .stub, .front h1')).toEqual([])
      })
    }
  })
}

test.describe('the phone screens for a standing place', () => {
  test.use({ viewport: { width: 390, height: 675 }, hasTouch: true })

  test('Compare and the ticket have no row and no seat', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openVenue(page, 2)
    await choose(page, 'Blok', 'Ayakta alan')
    await page.getByRole('button', { name: /^Ayakta alan, 2 kişi/ }).focus()
    await page.keyboard.press('Enter')
    await expect(title(page)).toHaveText('Ayakta alan, 2 kişi')
    await page.getByRole('button', { name: 'Bana öner' }).click()
    // Without motion a label shows its card at once.
    const third = sheet(page).getByRole('button', { name: /^Öneri 3/ })
    await third.focus()
    await page.keyboard.press('Enter')
    await expect(third).toHaveAttribute('aria-current', 'true')
    await expect(suggestion(page, 'En uygun fiyat')).toBeInViewport({ ratio: 1 })

    await sheet(page).getByRole('button', { name: 'Karşılaştır' }).click()
    const first = compare(page).locator('.card').first()
    await expect(first.getByRole('heading')).toHaveText('Ayakta')
    await expect(first).not.toContainText(/sıra|koltuk/i)
    await first.getByRole('button', { name: /^Bununla kal/ }).click()
    await proceedButton(page).click()
    await page.getByRole('button', { name: 'Demoyu tamamla' }).click()
    const ticket = page.getByRole('article', { name: 'Demo bilet' })
    await expect(ticket.locator('dl')).toHaveText(/^\s*Blok\s*Ayakta\s*$/)
    await expect(ticket).toBeInViewport({ ratio: 0.99 })
  })
})
