// Turkish strings from design/copy-tr.md. Strings marked "new" are not in that file.
import type { Group, Seat, SeatState } from '@/engine'

export const RIBBON = 'Bağımsız tasarım konsepti · Biletix ile bağlantılı değildir · Demo veriler'

export const toast = {
  noFit: (size: number, place: string) =>
    `Burada ${size} koltuk yan yana kalmadı. En yakını: ${place}.`,
  soldSeat: (size: number, place: string) =>
    size > 1
      ? `Bu koltuk dolu. ${size} yan yana yer için en yakını: ${place}.`
      : `Bu koltuk dolu. En yakın boş yer: ${place}.`,
  movedForSize: (size: number, place: string) =>
    `${size} koltuk burada yan yana sığmadı, en yakın yere taşıdık: ${place}`,
  /** new */
  refitted: (size: number, place: string) => `${size} kişilik yerin: ${place}`,
  /** The second sentence is new when it names a section. */
  soldOut: (section: string, other?: string) =>
    other
      ? `${section} tükendi. ${other}${other.endsWith('Blok') ? "'ta" : "'da"} yer var.`
      : `${section} tükendi. Yanındaki bloklarda yer var.`,
  standing: (isMobile: boolean) =>
    `Ayakta alanda duracağın noktaya ${isMobile ? 'dokun' : 'tıkla'}, oradan nasıl göründüğüne bak.`,
  place: 'Oraya yerleştir',
  /** new */
  goTo: (section: string) => `${section}'a git`,
}

export const venue = {
  title: 'Mekân',
  back: 'Etkinliğe dön',
  breadcrumb: 'Konum',
  size: 'Kişi sayısı',
  less: 'Bir kişi azalt',
  more: 'Bir kişi artır',
  people: (size: number) => `${size} kişi`,
  overview: 'Tüm mekân',
  suggest: 'Bana öner',
  map: (isMobile: boolean) => {
    const press = isMobile ? 'dokun' : 'tıkla'
    return `Yamaç Açıkhava haritası. Bölüme ${press}, yaklaş; koltuğa ${press}, grubunu yerleştir.`
  },
  hint: (isMobile: boolean) => `Bir bölüme ${isMobile ? 'dokun' : 'tıkla'}, yaklaş.`,
  /** new */
  sections: 'Bölümler',
  soldOut: 'Tükendi',
  /** new, as on the map labels */
  restrictedFrom: (price: string) => `Kısıtlı ${price}'den`,
  /** new */
  seats: (section: string) => `${section} koltukları`,
  /** new */
  row: (row: number) => `Sıra ${row}`,
  selected: 'Seçili yer',
}

/** The names of the seat legend. */
export const seatState: Record<SeatState | 'selected', string> = {
  available: 'Boş',
  selected: 'Senin grubun',
  sold: 'Dolu',
  restricted: 'Kısıtlı görüş',
  accessible: 'Tekerlekli sandalye',
}

/** new: what a screen reader says for one seat. */
export const seatLabel = (seat: Seat, isSelected: boolean, price: string) =>
  [
    `Sıra ${seat.row}, koltuk ${seat.number}`,
    ...(isSelected ? [seatState.selected] : []),
    seatState[seat.state],
    ...(seat.state === 'sold' ? [] : [price]),
  ].join(', ')

/** The title of a selected place: "{yer}", or "Ayakta alan, {N} kişi". */
export const placeTitle = (group: Group, label: string) =>
  group.pit ? `${label}, ${venue.people(group.size)}` : label

export const panel = {
  region: 'Seçili yer',
  lines: 'Çizim',
  close: 'Seçimi kapat',
  details: 'Detaylar',
  /** The suffix is always "'i" (spec §9, gap 4). */
  detailsText: (distance: number, height: number, angle: number, share: number) =>
    `Sahneye ${distance} m, sahneden ${Math.abs(height).toLocaleString('tr-TR')} m ${
      height < 0 ? 'aşağıda' : 'yukarıda'
    }, açı ${angle}°, sahnenin %${share}'i açık`,
  perPerson: (price: string) => `Kişi başı ${price}, hizmet dahil`,
  feeIncluded: 'Hizmet bedeli dahil',
  compare: 'Karşılaştır',
  proceed: (group: Group) =>
    group.pit
      ? `${group.size} kişiyle devam et`
      : group.size > 1
        ? `Bu ${group.size} yerle devam et`
        : 'Bu yerle devam et',
  preview: (place: string, labels: string[]) =>
    `${place} konumundan sahne görünümü: ${labels.join(', ')}`,
  /** new */
  view: 'Görüş özellikleri',
  /** new, for screen readers before a chip that names an obstruction */
  warning: 'Uyarı: ',
  /** new, announced after a move */
  changed: (chips: string[]) => `Değişen: ${chips.join(', ')}`,
}

/** The four step buttons: what is on the button, and (new) what a screen reader adds. */
export const step = {
  seats: {
    left: ['Yan koltuk', 'sola'],
    forward: ['Öne', 'bir sıra'],
    back: ['Arkaya', 'bir sıra'],
    right: ['Yan koltuk', 'sağa'],
  },
  standing: {
    left: ['Sola', '1,4 metre'],
    forward: ['Öne', '1,4 metre'],
    back: ['Arkaya', '1,4 metre'],
    right: ['Sağa', '1,4 metre'],
  },
}

export const suggestions = {
  title: (size: number) => (size > 1 ? `${size} kişi, yan yana` : 'Tek kişilik öneriler'),
  sheet: 'Öneriler',
  close: 'Önerileri kapat',
}

export const compare = {
  title: 'Aynı an, farklı yerlerden',
  screen: 'Karşılaştırma',
  close: 'Kapat',
  current: 'Şu anki seçimin',
  base: 'Karşılaştırma buna göre',
  keep: 'Bununla kal',
  choose: 'Bunu seç',
}
