# Spec: NOVA ECHO ticket flow

What the prototype does today, for rebuilding it in code. Values are read from the live prototype, not from memory.
Strings are in `copy-tr.md`, logic and drawing in `engine.js`, data in `venue-geometry.json`, pictures of each state in `screens/`.

**Fixed rules of the concept**
- The ribbon "Bağımsız tasarım konsepti · Biletix ile bağlantılı değildir · Demo veriler" is on every screen.
- "biletix" is plain text with a small "Konsept" tag. No logo file.
- No payment fields. The flow ends in a demo confirmation that says no ticket was issued.

---

## 1. Design tokens

### Colours

| Token | Value | Use |
|---|---|---|
| `blue` | `#024DDF` | Primary button, links in tables, rating bars, confirmation background |
| `blue-hover` | `#0A5BFA` | Primary button hover |
| `ink` | `#0B1020` | Text on light |
| `mute` | `#535B72` | Secondary text on light |
| `line` | `#DEE3EE` | Dividers, suggestion card border |
| `line-button` | `#C5CDDD` | Outline button border (`ink` on hover) |
| `night` | `#040818` | App background, venue, empty preview |
| `white` | `#FFFFFF` | Panels, white button |
| `white-hover` | `#E6EEFF` | White button hover |
| `ribbon-bg` / `ribbon-text` | `#E8EFFE` / `#1A2647` | Ribbon |
| `chip` | `#EDF1F9` | View chips, group size buttons |
| `summary-bg` | `#EFF3FA` | Summary screen |
| `ticket-dash` | `#C9D2E4` | Dashed ticket line |
| `amber` | `#FFB224` | The selected group, everywhere: map, plan inset, "changed" flash |
| `amber-text` | `#241600` (chip), `#1A1200` (seat numbers) | Text on amber |
| `warn-bg` / `warn-text` | `#FDEBDD` / `#7A2F04` | Chip that names an obstruction |
| `low` | `#B4470B` bars, `#8F3705` text | "Kısıtlı görüş" rating |
| `rating-empty` | `#CBD3E3` | Unfilled rating bar |
| `focus` | `#7FB2FF` | Focus ring, 3px solid, offset 3px |
| `glass` | `rgba(6,12,34,.9)` | Dark controls on the map |
| `glass-soft` | `rgba(4,9,28,.84)` | Controls and inset on the preview |
| `glass-line` | `rgba(255,255,255,.24)` | 1px inner line on dark controls |
| `glass-hover` | `#13214D` button, `#17275C` chip, `#1A2B60` stepper | Hover on dark controls |
| `step` | `rgba(22,38,92,.94)`, line `rgba(255,255,255,.3)`, hover `#2B4590` | Seat step buttons |
| `step-off` | `rgba(9,16,42,.92)`, text `#8492BC`, line `rgba(255,255,255,.12)` | Disabled step buttons |
| `event-text` | `#C3CEE8` hero, `#DCE4F7` timeline, `#D5DEF5` map key | Secondary text on photos |

**Category colours**

| Category | Seats, label border | Terrace, two alternating rows |
|---|---|---|
| Kategori 1 | `#FFFFFF` | `#33426E` `#3E4F80` |
| Kategori 2 | `#8FE3FF` | `#1A4A78` `#20598E` |
| Kategori 3 | `#C3B1FF` | `#3A3478` `#473F8E` |
| Ayakta | area `#0A4BE0`, hover `#1660FF`, label `#A9CBFF`, key dot `#2B74FF` | |
| Sold out | label text `#9AA6C6`, line `rgba(150,165,200,.3)` | `#141D38` `#18223F` |

`venue-geometry.json` lists `#0066FF` for Ayakta. The prototype does not use that value.

### Type

Archivo variable (Google Fonts, `wdth` 62–125, `wght` 400–900). Fallback: Helvetica Neue, Arial, sans-serif.
Base 16px / 1.45. `cqw` = 1% of the app container width.

"Wide" = `font-stretch: 125%; letter-spacing: -.03em`. Used for display text only.

| Role | Desktop | Mobile (≤ 760px) | Weight | Line height | Tracking |
|---|---|---|---|---|---|
| Event name (wide) | 12.9cqw, one line | 23.5cqw, two lines | 800 | .8 / .84 | -.03em |
| Timeline hour (wide) | 17cqw | 21.5cqw | 800 | .82 | -.03em |
| Section display (wide) | clamp(34px, 5cqw, 68px) | same | 800 | 1 | -.03em |
| Scroll scene title (wide) | clamp(34px, 4.6cqw, 64px) | same | 800 | 1.02 | -.03em |
| Confirmation title (wide) | clamp(44px, 5.4cqw, 76px) | 38px | 800 | .98 | -.03em |
| Summary title (wide) | 44px | 29px | 800 | 1.05 | -.03em |
| Group size title (wide) | 42px | 31px | 800 | 1.05 | -.03em |
| Ticket event name (wide) | 33px | 25px | 800 | 1 | -.03em |
| Timeline step title | 34px | 27px | 700 | 1.15 | -.02em |
| Total price | 31px | 23px | 750 | 1.1 | -.03em |
| Panel, sheet title | 29px | 21–22px | 750 | 1.12 | -.028em |
| Practical answer | 25px | 21px | 650 | 1.28 | -.018em |
| Hero fact | 22px | 20px | 700 | 1.25 | -.015em |
| Compare column title | 21px | 21px | 700 | 1.2 | -.02em |
| Lead text | 18–20px | 17px | 400 | 1.45 | 0 |
| Button | 17px | 17px, 15px over the open sheet | 650 | 1.45 | 0 |
| Chip | 15px | 13.5px | 550, rating 700 | 1.45 | 0 |
| Small | 14px | 12.5–14.5px | 400–600 | 1.45 | 0 |
| Ribbon | 12.5px | 10.6px | 500 | 1.45 | 0 |
| Map label name / price | 16 / 14px | 12 / 10px | 800 / 600 | | 0 |

### Spacing

No strict scale. The values that repeat: **4, 8, 10, 12, 14, 16, 18, 20, 24, 28, 40**.

| Where | Desktop | Mobile |
|---|---|---|
| Event side padding | 40 | 20 |
| Venue overlay inset | 24 | 12 |
| Seat panel text | 20 28 22 | 14 16 16 |
| Preview overlay inset | 16 | 10 |
| Compare padding | 26 32 | 16 |
| Ticket text | 30 34 32 | 18 |
| Practical answers section | 112 40 150 | 72 20 130 |

### Radius

`6` tag · `9` view chip · `10` stepper button · `12` dark chip, tooltip, map label · `14` button, overlay, inset ·
`16` size button, toast · `18` card · `20` sticky bar · `26` ticket, sheet top · `28` group size dialog. Rating bar `2`.
Mobile: seat sheet and ticket `22`, dialog `24`, map label `7`.

### Shadow

| Element | Value |
|---|---|
| Sticky bar | `0 14px 44px rgba(0,8,40,.38)` |
| Toast | `0 12px 40px rgba(0,6,30,.45)` |
| Summary ticket | `0 20px 60px rgba(20,40,100,.12)` |
| Demo ticket | `0 40px 90px rgba(0,16,80,.45)` |
| Map tooltip | blur 18, `rgba(0,0,0,.4)` |

### Sizes and layers

- Ribbon 32px high. App is one full-height column (`100vh`, min 560px).
- Buttons min 52px high, dark chips min 44px, stepper buttons 44×44, size buttons 68×76.
- Seat panel: right 58% of the venue on desktop, bottom 66% on mobile.
- Plan inset 168×124; 132×98 in Compare; 104×78 on mobile.
- Summary max width 1240px, ticket columns 1.18 : 1. Demo ticket 390px, 320px on mobile.
- Z order: map 0, legend 3, header and bottom actions 4, seat panel 5, toast and keyboard section list 6, suggestions 7, group size dialog 8, Compare 9.

### Breakpoints (container width, not window width)

- **≤ 1180px:** the seat legend and the category list are hidden. The hint line stays.
- **≤ 760px:** mobile layout. The event name breaks into two lines, the seat panel becomes a bottom sheet, suggestions and Compare stack in one column, `.dsk` text swaps for `.mob` text ("tıkla" → "dokun").

---

## 2. Motion tokens

| What | Duration | Easing |
|---|---|---|
| Map camera: overview ↔ section, section → group | 700ms | ease-in-out cubic; zoom on a log curve |
| Preview camera, same section | 480ms | ease-in-out cubic |
| Preview camera, other section | 700ms | ease-in-out cubic |
| Outline drawing during a preview move | in over the first 20% of the move, hold 420ms, out 420ms | linear |
| Cone in the plan inset | 480ms | ease-out cubic |
| Changed chip flash (amber) | 1500ms, solid until 55% | ease |
| Seat panel in, desktop (from 12% right) | 380ms | `cubic-bezier(.2,.8,.2,1)` |
| Seat sheet in, mobile (from 24% down) | 380ms | `cubic-bezier(.2,.8,.2,1)` |
| Suggestions in (from 24% down) | 340ms | `cubic-bezier(.2,.8,.2,1)` |
| Bottom actions rise above the mobile sheet | 350ms | ease |
| Sticky bar in and out | 300ms | ease |
| Demo ticket lands (from 70vh down, 9° → -3°) | 950ms | `cubic-bezier(.16,1,.3,1)` |
| Button hover / press (scale .98) | 150ms | ease |
| Toast stays | 7000ms | none, it appears and disappears at once |

Ease-in-out cubic: `t < .5 ? 4t³ : 1 - (-2t + 2)³ / 2`.

**Scroll story on the event page.** Scroll position drives it, not time.
- Timeline section 440vh, sticky. With `T` = progress 0–1: `c = clamp(3.6T - .3, 0, 3)`. Photo `i` fades in over `c = i - .75 … i - .25`. Step text is full within .34 of its number and gone at .5.
- Track dots at 0, 25, 56.25 and 100% (the real hours, 19.00–23.00). The line runs between them with `c`.
- Preview scene 300vh, sticky. `journeyCamera(progress)` in `engine.js`. Caption changes at y = 28 and y = 17.
- Sticky bar shows after 70% of the first screen.

**Reduced motion** (`prefers-reduced-motion: reduce`): all CSS animations and transitions are off; map, preview and cone jump to the end state. The scroll story still follows the scroll, because the person moves it.

---

## 3. State model

```
step        'event' | 'venue' | 'sum' | 'done'
N           1–8, default 2
asked       has the group size been answered
sectionId   null | 'A'…'K' | 'L' | 'R' | 'P'
selection   null | Group
lines       "Çizim" on or off, kept between seats
details     "Detaylar" open or closed, kept between seats
suggestions open or closed
compare     null | up to 3 groups
message     null | { text, group? }
changed     which chips differ from the last seat
```

"Baştan başla" resets everything except `lines`.

---

## 4. UI states per screen

### Event: `state-01-event.png`, `state-02-event-timeline.png`, `artboard-4-mobile-event.png`

| State | What shows |
|---|---|
| First screen | Photo, event name, then the crowd cut-out on top of the name. Two facts and "Yerini seç". No bar. |
| Scrolled past 70% | Sticky bar: date, "1.450 ₺'den", "Kısıtlı görüş 1.150 ₺'den", "Yerini seç" |
| Timeline, 4 steps | One full photo per step, large hour, title, text, progress line |
| Preview scene | Live preview from the top row down to the standing area, 3 captions |
| Practical answers | White section, 4 questions, "Yerini seç" |

Layer order in the first screen: photo → name → `event-hero-foreground.webp` (same crop) → gradient, texts, button.

### Venue

| State | What shows | Screen |
|---|---|---|
| Group size | Dialog over the dimmed map, 1–8. Cannot be dismissed without an answer. | `state-03` |
| Overview | Whole venue, label with name and price on each section, map key | `state-04`, `artboard-5` |
| Section hovered | White outline, lighter terrace, pointer cursor | |
| Section open | Camera glides in, others dim to 40–50%, labels fade, row numbers and seat legend appear | `state-05` |
| Free seat hovered | Pale capsule over the N seats, tooltip with row, seats, total | `state-06` |
| Seat hovered, no fit | Outlined capsule on the nearest place that fits, tooltip says so | |
| No fit clicked | Toast with "Oraya yerleştir" | `state-07` |
| Sold seat clicked | Toast "Bu koltuk dolu…" with "Oraya yerleştir" | |
| Group selected | Amber capsule with seat numbers, cone on the map, seat panel | `state-08`, `artboard-6` |
| "Çizim" on | Button turns white, outline drawing stays, the blocker is amber | |
| Step unavailable | That step button is disabled | |
| "Detaylar" open | Distance, height, angle, visible share | |
| Suggestions | Sheet with up to 3 cards, each with a live preview | `state-12` |
| Compare | Up to 3 columns: preview, inset, place, price, chips, differences | `state-09`, `artboard-3` |
| Standing area open | Toast asks for a point. No legend. | |
| Standing point selected | Amber dot; step buttons move 1.4 m | |

**Seat states: shape and colour, never colour alone**

| State | Zoomed in | Overview |
|---|---|---|
| available | filled dot, category colour | filled dot |
| restricted | ring with the left half filled | dot at 55% opacity |
| accessible | rounded square with a wheelchair | filled dot |
| sold | small dark dot | dark dot |
| selected | amber capsule, white edge, numbers | |

The zoomed form starts above 15 px per metre.

**Getting back to the whole venue:** "Tüm mekân", "Mekân" in the breadcrumb, Esc, or zooming out with the wheel.
**Esc** closes one layer at a time: Compare → suggestions → back to overview.
**Arrow keys** move the selected group: left and right in the row, up = one row forward, down = one row back.
**Wheel** in on the overview opens the section under the pointer. Inside a section it zooms, at most 74 px per metre. Drag to pan starts after 5 px.

### Summary: `state-10-summary.png`, `artboard-7-mobile-summary.png`

One state. Preview and inset, place, chips, four hours, price split, "Demoyu tamamla". "Yeri değiştir" returns to the venue with the same group and zoom.

### Confirmation: `state-11-confirmation.png`

One state. The ticket lands, "Demo bilet, girişte geçerli değildir", "Baştan başla".

### Not designed yet

- **Loading.** The canvases stay dark until the six engine images settle. There is no loading state.
- **Image error.** A failed image is skipped and the rest draws. There is no message.

---

## 5. Rating and view words

Measured to the singer's spot, 2.5 m behind the stage edge: `distance = hypot(x, y + 2.5)`, `angle = |atan2(x, y + 2.5)|` in degrees.
A group is judged from its middle. Its `visibleShare` is the lowest of its seats.

| Rating | Rule, first match wins | UI text | Bars |
|---|---|---|---|
| Kısıtlı | `visibleShare < 95` **or** `angle > 78` | Kısıtlı görüş | 1 |
| Mükemmel | `angle < 30` **and** `distance < 33` **and** `visibleShare ≥ 98` | Mükemmel görüş | 3 |
| İyi | everything else | İyi görüş | 2 |

Always exactly three chips:

| Chip | Rule |
|---|---|
| Distance | < 13 m Sahnenin dibinde · < 24 Sahneye yakın · < 32 Orta mesafe · else Uzaktan, geniş açı |
| Angle | < 11° Tam karşıdan · < 33 Hafif sağdan/soldan · < 62 Sağ/Sol çaprazdan · else Tam sağ/sol yandan |
| Sight, when `visibleShare < 98` | what blocks most: Ses masası önünde · Kule sahneyi kesiyor · Ekran sahneyi kapatıyor · Sahne kısmen kapalı (warning colours) |
| Sight, otherwise | side screens. Both ≥ 92% visible: Ekranlar net. One below: "Sol/Sağ ekran kısmen", or "görünmüyor" under 8%. Both below: Ekranlar kısmen, or Yalnız sol/sağ ekran. Both 0: Ekranlar görünmüyor |

A side screen counts as 0% when the seat is behind it or more than 76° off its axis.

The standing area has no `visibleShare` in the data. The engine computes it from 36 sight lines.

### Suggestions ("Bana öner")

1. **En iyi görüş**: highest score (formula in `describeView`).
2. **Dengeli**: cheaper than 1 and not "Kısıtlı", highest `score - pricePerPerson / 9000`.
3. **En uygun fiyat**: lowest total, then highest score. This is normally a restricted view, and the card says so.

Accessible seats and the standing area are never suggested. With no fit for one of the three, its card is left out.

### Compare

Current group first, then the suggestions. If that makes four, the suggestion most like the current group is dropped.
Differences are worded against the first column: more than 2.5 m, more than 9°, any price gap.

---

## 6. Price rules

- All prices are per person in TRY and **include the service fee**.
- A seat rated "Kısıtlı" (section 5), by hidden stage or by angle alone, costs `restrictedPrice` = 80% of the category price, rounded to 50 ₺. It is drawn and named as a restricted seat. `venue-geometry.json` marks only the hidden-stage seats; the engine adds the others (ADR-13).

| Category | Price | Restricted |
|---|---|---|
| Kategori 1 | 2.450 ₺ | 1.950 ₺ |
| Kategori 2 | 1.950 ₺ | 1.550 ₺ |
| Kategori 3 | 1.450 ₺ | 1.150 ₺ |
| Ayakta | 1.650 ₺ | none |

- Group total = sum of its seats. A group can mix both prices. Then the panel shows "Hizmet bedeli dahil" instead of a price per person.
- Summary split: `fee = round(total × 0.06)`, `tickets = total - fee`. Example: 7.350 ₺ = 6.909 ₺ + 441 ₺.
- Format: dot for thousands, space, ₺ (`1.450 ₺`).
- "From" price on the event page: 1.450 ₺, with restricted view from 1.150 ₺ on its own line.

---

## 7. Edge cases

| Case | Behaviour |
|---|---|
| N seats don't fit here | Click: toast with the nearest fit, same section first, then the whole venue. The current selection stays. |
| Group size raised, selection no longer fits | The group moves to the nearest fit and a toast says where. This can change the section. |
| Group size lowered or raised, still fits | Refit around the middle seat of the old group |
| N = 1 or 8 | The − or + button is disabled |
| Sold-out section (B) | Label "Tükendi", grey, not clickable by cursor. A click shows "B Blok tükendi. Yanındaki bloklarda yer var." |
| Sold seat | Toast with the nearest free place |
| Accessible seat | Selectable only by clicking it. The group may include normal seats next to it. Its steps can then use accessible seats too. |
| Standing area | No seat numbers. A click places the group at that point, kept 13.2 m from the centre and off the sound desk. |
| Step at the end of a row or section | Button disabled. Steps skip over taken seats and rows without room. |
| "Sağ Yan" section | Seat numbers run the other way, so left and right are swapped in the engine |
| Overlays | Picking from suggestions or Compare closes them and moves the camera there |
| Reduced motion | See section 2 |

---

## 8. Reference results

Use these as test cases. Your build should give the same values.

| Call | Place | Distance | Azimuth | Share | Rating | Chips | Total |
|---|---|---|---|---|---|---|---|
| `fitGroup(D7-4, 3)` | D Blok, sıra 7, koltuk 3–5 | 25.85 | 19.3 | 100 | Mükemmel | Orta mesafe · Hafif sağdan · Sol ekran kısmen | 7.350 ₺ |
| `fitGroup(H11-12, 3)` | H Blok, sıra 11, koltuk 11–13 | 31.47 | -8.3 | 100 | Mükemmel | Orta mesafe · Tam karşıdan · Ekranlar net | 5.850 ₺ |
| `fitGroup(F11-4, 3)` | F Blok, sıra 11, koltuk 3–5 | 30.03 | -63.4 | 89 | Kısıtlı | Orta mesafe · Tam sol yandan · Kule sahneyi kesiyor | 3.450 ₺ |
| `fitGroup(L4-6, 2)` | Sol Yan, sıra 4, koltuk 5–6 | 23.35 | -91.0 | 100 | Kısıtlı | Sahneye yakın · Tam sol yandan · Ekranlar görünmüyor | 2.300 ₺ |
| `standingGroup(2, 0, 5)` | Ayakta alan | 7.50 | 0.0 | 100 | Mükemmel | Sahnenin dibinde · Tam karşıdan · Ekranlar kısmen | 3.300 ₺ |
| `fitGroup(D4-7, 3)` | `null`; nearest: D Blok, sıra 6, koltuk 7–9 | | | | | | |

| N | Possible groups | En iyi görüş | Dengeli | En uygun fiyat |
|---|---|---|---|---|
| 1 | 1088 | C, sıra 7, 8 · 2.450 ₺ | H, sıra 11, 18 · 1.950 ₺ | Sol Yan, sıra 1, 11 · 1.150 ₺ |
| 2 | 621 | C, sıra 8, 11–12 · 4.900 ₺ | H, sıra 11, 15–16 · 3.900 ₺ | Sol Yan, sıra 1, 10–11 · 2.300 ₺ |
| 3 | 367 | C, sıra 8, 5–7 · 7.350 ₺ | H, sıra 11, 11–13 · 5.850 ₺ | Sol Yan, sıra 1, 9–11 · 3.450 ₺ |
| 8 | 27 | I, sıra 12, 5–12 · 15.600 ₺ | F, sıra 15, 15–22 · 11.600 ₺ | Sağ Yan, sıra 1, 3–10 · 9.200 ₺ |

Seats: 2012 in 13 sections. 810 available, 278 restricted, 12 accessible, 912 sold.

---

## 9. Known gaps in the prototype

Found while preparing this package. The design was not changed. Decide on each before or while building.

1. **Low rating at full price.** 91 available seats in the side sections are rated "Kısıtlı görüş" only because of their angle (> 78°), and cost the full 1.450 ₺. Their data says `restricted: false`, so the map draws them as normal seats. **Decided:** they get the restricted price (ADR-13).
2. **Map labels show only the category price.** Cheaper restricted seats are not mentioned on the overview.
3. **Keyboard.** Sections can be reached with Tab, but the standing area is missing from that list. A first seat cannot be chosen by keyboard on the map, only through "Bana öner". After that the arrow keys work.
4. **Turkish suffix in "Detaylar".** The text always ends in `%…'i açık`. With 100 it should read `%100'ü açık`, and other numbers need their own suffix.
5. **No loading state** (section 4).
