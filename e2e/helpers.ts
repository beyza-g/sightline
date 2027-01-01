// Steps that the venue tests share. A change to the controls of the venue changes only this file.
import { expect, type Locator, type Page } from '@playwright/test'

export const DESKTOP = { width: 1440, height: 900 }

/** Points on the page at 1440×900. The map glides to the same camera every time. */
export const SECTIONS = { B: { x: 564, y: 564 }, D: { x: 888, y: 576 } }
export const SEAT_D7_4 = { x: 602, y: 557 }
/** B on the overview of a phone, by the width of the page. */
export const PHONE_B = { 390: { x: 111, y: 458 }, 320: { x: 92, y: 287 } }

const isPhone = (page: Page) => page.viewportSize()!.width <= 760

/** The camera glides for up to 850 ms. A focused control or a click needs the end position. */
export const glide = (page: Page) => page.waitForTimeout(1000) // eslint-disable-line playwright/no-wait-for-timeout

export const panel = (page: Page) => page.getByRole('region', { name: 'Seçili yer' })
/** "Bu 3 yerle devam et" on desktop, "Devam et" on a phone. */
export const proceedButton = (page: Page) => panel(page).getByRole('button', { name: /devam et$/i })
/** The handle of the seat sheet on a phone. */
export const handle = (page: Page) => panel(page).getByRole('button', { name: /^Paneli / })
/** Shows the parts that only the full sheet of a phone has. From the half one. */
export async function showDetails(page: Page) {
  if (!isPhone(page)) return
  await handle(page).click()
  await expect(handle(page)).toHaveAccessibleName('Paneli küçült')
}
export const title = (page: Page) => panel(page).getByRole('heading', { level: 2 })

/** The button of a suggestion, by its kind. */
export const suggestion = (page: Page, kind: 'En iyi görüş' | 'Dengeli' | 'En uygun fiyat') =>
  page
    .getByRole('dialog', { name: 'Öneriler' })
    .getByRole('listitem')
    .filter({ hasText: kind })
    .getByRole('button')

/** One of the lists of the top bar on a phone, by the start of its button's name. */
export const menu = (page: Page, name: 'Blok' | 'Sıra' | 'Koltuk' | 'Kişi sayısı') =>
  page.locator('.header').getByRole('button', { name: new RegExp(`^${name}`) })

/** Opens a list of the top bar and chooses an option. */
export async function choose(page: Page, name: Parameters<typeof menu>[1], option: string) {
  await menu(page, name).click()
  // The start of the option, up to its details: "Sıra 1" and not "Sıra 10".
  await page.getByRole('option', { name: new RegExp(`^${option}(?!\\d)`) }).click()
  await expect(page.getByRole('listbox')).toHaveCount(0)
}

/** The size, on a venue that asks for it. */
export async function openVenue(page: Page, size = 3) {
  await page.goto('/mekan')
  await answerSize(page, size)
}
export async function answerSize(page: Page, size = 3) {
  await page.getByRole('button', { name: `${size} kişi`, exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // The canvas draws once its images are there.
  await page.waitForLoadState('networkidle') // eslint-disable-line playwright/no-networkidle
}

/** The open section by Blok ▾, such as "D Blok"; null is the overview. */
export async function expectSection(page: Page, name: string | null) {
  await expect(page.getByTestId('section-menu').locator('.text')).toHaveText(name ?? 'Blok')
}

/** The whole venue, with the block of the selected seat in Blok ▾, or "Blok" without one. */
export async function expectOverview(page: Page, block: string | null = null) {
  await expectSection(page, block)
  await expect(page.getByRole('button', { name: 'Tüm mekân' })).toHaveCount(0)
}

/**
 * Opens a section without a seat, from the overview, as a tap on the map does. Through the state
 * that the tab keeps, so that it needs no point on the map for each size.
 */
export async function enterSection(page: Page, id: string) {
  await page.evaluate((sectionId) => {
    const kept = JSON.parse(sessionStorage.getItem('sightline-flow')!) as object
    sessionStorage.setItem('sightline-flow', JSON.stringify({ ...kept, sectionId }))
  }, id)
  // Not a reload: the history entry of an open layer would win over the kept state.
  await page.goto('/')
  await page.goto('/mekan')
  await page.waitForLoadState('networkidle') // eslint-disable-line playwright/no-networkidle
  await expectSection(page, `${id} Blok`)
  await glide(page)
}

/** The box of an element. Firefox adds 0.00003 px to some sizes, so hundredths are enough. */
export async function boxOf(locator: Locator) {
  const { x, y, width, height } = (await locator.boundingBox())!
  const round = (n: number) => Math.round(n * 100) / 100
  return { x: round(x), y: round(y), width: round(width), height: round(height) }
}

/** The seat that Tab reaches in the open section. */
export const focusSeats = (page: Page) => page.locator('[role=gridcell][tabindex="0"]').focus()

/** Opens a section with a click on the map, on desktop. */
export async function openSection(page: Page, id: keyof typeof SECTIONS) {
  await page.mouse.click(SECTIONS[id].x, SECTIONS[id].y)
  await expectSection(page, `${id} Blok`)
  await glide(page)
}

/** Clicks seat 4 of row 7 in the open section D, on desktop: three people sit on 3–5. */
export const pickSeat = (page: Page) => page.mouse.click(SEAT_D7_4.x, SEAT_D7_4.y)
