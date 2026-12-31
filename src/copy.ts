// Turkish strings from design/copy-tr.md. Strings marked "new" are not in that file.
import type { Direction, Group, Seat, SeatState } from '@/engine'

/** new: while the pictures of the venue are on their way (spec §9, gap 5). */
export const LOADING = 'Yükleniyor…'

/** new: a file of the app is missing (missingCode.ts) */
export const missingCode = {
  text: 'Sayfanın bir parçası yüklenemedi.',
  retry: 'Tekrar dene',
}

export const event = {
  /** The right side of the header (docs/v1.2-design.md). A phone has no room for the day. */
  header: { name: 'NOVA ECHO', date: '12 Haziran 2027', day: ', Cumartesi' },
  name: ['NOVA', 'ECHO'],
  photo: 'Gece, açık havada mavi ışıklar içindeki sahne ve önünde oturan kalabalık',
  facts: [
    ['12 Haziran 2027, Cumartesi', 'Yamaç Açıkhava, İstanbul'],
    ["21.15'te sahnede", "Kapılar 19.00'da açılır"],
  ],
  pickSeat: 'Yerini seç',
  /** new, the heading of the timeline for screen readers */
  timelineTitle: 'Gecenin akışı',
  timeline: [
    {
      hour: '19.00',
      title: 'Kapılar açılır',
      text: 'Hava hâlâ aydınlık. Yerini bul, vadiye karşı otur, acele etme.',
      photo: 'Gün batımında boş taş amfitiyatro',
    },
    {
      hour: '20.00',
      title: 'Ön grup çıkar',
      text: "Güneş inerken ilk şarkılar. Geç kalırsan NOVA ECHO'yu kaçırmazsın.",
      photo: 'Akşamüstü amfitiyatroda gitar çalan ön grup sanatçısı, arkadan',
    },
    {
      hour: '21.15',
      title: 'NOVA ECHO sahnede',
      text: 'Işıklar söner, ekranlar açılır. Bu saatte yerinde ol.',
      photo: 'Mavi sis içinde sahnedeki grubun silueti ve ayaktaki kalabalık',
    },
    {
      hour: '~23.00',
      title: 'Gece biter',
      text: 'Bitiş saati yaklaşıktır. Dönüş servisleri çıkışta bekler.',
      photo: 'Gecenin sonunda ellerini kaldırmış kalabalık ve uzakta parlayan sahne',
    },
  ],
  previewTitle: 'Almadan önce, koltuğundan bak.',
  /** The place, and what it is like there (docs/v1.2-design.md). */
  previewCaptions: [
    ['En üst sıra', 'Bütün sahne, uzaktan'],
    ['Orta tribün', 'Karşıdan ve net'],
    ['Ayakta', 'Sahnenin dibinde, kalabalığın içinde'],
  ],
  previewCanvas: 'Kaydırdıkça en arka sıradan sahne önüne yaklaşan görünüm',
  answersTitle: 'Gitmeden bilmen gerekenler',
  answers: [
    {
      question: 'Oturacak mıyım, ayakta mı?',
      answer: 'İkisi de var. Tribünler numaralı, sahne önü ayakta.',
      detail: 'Ayakta alanda yer numarası yoktur; erken gelen öne geçer.',
    },
    {
      question: 'Yaş sınırı',
      answer: '7 yaş altı alınmaz. 16 yaş altı bir yetişkinle girer.',
      detail: 'Demo etkinlik kuralıdır.',
    },
    {
      question: 'Nasıl giderim?',
      answer: 'Metrodan ring servisle 12 dakika.',
      detail: "Servisler 18.00'den itibaren 10 dakikada bir. Otopark sınırlı.",
    },
    {
      question: 'Son dönüş',
      answer: 'Son servis 23.45, son metro 00.20.',
      detail: 'Konser biterken çıkarsan ikisine de rahat yetişirsin.',
    },
  ],
  bar: {
    date: '12 Haziran',
    dateRest: ', Cumartesi 21.15',
    /** The cheapest seats. Written out, because the event page does not load the engine for them. */
    from: "1.450 ₺'den",
    restrictedFrom: "Kısıtlı görüş 1.150 ₺'den",
  },
}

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
  /** Starts with the words on the link (new), so that speech input finds it by them. */
  back: 'NOVA ECHO, etkinliğe dön',
  /** The header of the venue on desktop (docs/v1.2-design.md). */
  toEvent: 'Etkinlik',
  event: 'NOVA ECHO',
  breadcrumb: 'Konum',
  size: 'Kişi sayısı',
  less: 'Bir kişi azalt',
  more: 'Bir kişi artır',
  people: (size: number) => `${size} kişi`,
  overview: 'Tüm mekân',
  suggest: 'Bana öner',
  /** The buttons of the map on a phone (docs/v1.2-design.md). */
  zoomIn: 'Yakınlaştır',
  zoomOut: 'Uzaklaştır',
  map: (isMobile: boolean) => {
    const press = isMobile ? 'dokun' : 'tıkla'
    return `Yamaç Açıkhava haritası. Bölüme ${press}, yaklaş; koltuğa ${press}, grubunu yerleştir.`
  },
  /** The card on the overview of the desktop (docs/v1.2-design.md). */
  askTitle: 'Nereden izlemek istersin?',
  askText: 'Bir bölüme tıkla, koltuğundan ne göreceğini gör.',
  /** Under "Bana öner" on a phone (docs/v1.2-design.md). */
  suggestHint: 'ya da bir bölüme dokun, yaklaş',
  category: 'Kategori',
  soldOut: 'Tükendi',
  /** new, as on the map labels */
  restrictedFrom: (price: string) => `Kısıtlı ${price}'den`,
  /** new: the price of the open section */
  perPerson: (price: string) => `Kişi başı ${price}`,
  /** new */
  seats: (section: string) => `${section} koltukları`,
  /** new */
  row: (row: number) => `Sıra ${row}`,
  selected: 'Seçili yer',
}

/** The top bar of the venue on a phone (docs/v1.2-design.md). */
export const selectors = {
  section: 'Blok',
  row: 'Sıra',
  seat: 'Koltuk',
}

/** The names of the seat legend. */
export const seatState: Record<SeatState | 'selected', string> = {
  available: 'Boş',
  selected: 'Senin grubun',
  sold: 'Dolu',
  restricted: 'Kısıtlı görüş',
  accessible: 'Tekerlekli sandalye',
}
/** The one-line legends on a phone have no room for "görüş". */
export const RESTRICTED_SHORT = 'Kısıtlı'

/** new: what a screen reader says for one seat. */
export const seatLabel = (seat: Seat, isSelected: boolean, price: string) =>
  [
    `Sıra ${seat.row}, koltuk ${seat.number}`,
    ...(isSelected ? [seatState.selected] : []),
    seatState[seat.state],
    ...(seat.state === 'sold' ? [] : [price]),
  ].join(', ')

/** "3–5", or "3" for one person. */
export const seatNumbers = ({ seats }: Group) =>
  seats.length > 1 ? `${seats[0]!.number}–${seats.at(-1)!.number}` : `${seats[0]?.number ?? ''}`

/** The title of a selected place: "{yer}", or "Ayakta alan, {N} kişi". */
export const placeTitle = (group: Group, label: string) =>
  group.pit ? `${label}, ${venue.people(group.size)}` : label

/** The same title in two lines for a ticket: where, and the large numbers under it. */
export const placeLines = (group: Group): [string, string] =>
  group.pit
    ? ['Ayakta alan,', venue.people(group.size)]
    : [`${group.section.name}, sıra ${group.row.row}, koltuk`, seatNumbers(group)]

/**
 * The possessive ending of a number from 0 to 100, as it is read: "%100'ü", "%96'sı". It follows
 * the last word: the unit, else the ten, else "yüz" or "sıfır".
 */
export function possessive(n: number) {
  if (n % 10) return ['i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][(n % 10) - 1]!
  if (n % 100) return ['u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'][(n % 100) / 10 - 1]!
  return n ? 'ü' : 'ı'
}

export const panel = {
  region: 'Seçili yer',
  lines: 'Çizim',
  close: 'Seçimi kapat',
  details: 'Detaylar',
  detailsText: (distance: number, height: number, angle: number, share: number) =>
    `Sahneye ${distance} m, sahneden ${Math.abs(height).toLocaleString('tr-TR')} m ${
      height < 0 ? 'aşağıda' : 'yukarıda'
    }, açı ${angle}°, sahnenin %${share}'${possessive(share)} açık`,
  perPerson: (price: string) => `Kişi başı ${price}, hizmet dahil`,
  feeIncluded: 'Hizmet bedeli dahil',
  compare: 'Karşılaştır',
  proceed: (group: Group) =>
    group.pit
      ? `${group.size} kişiyle devam et`
      : group.size > 1
        ? `Bu ${group.size} yerle devam et`
        : 'Bu yerle devam et',
  /** The seat sheet of a phone (docs/v1.2-design.md). */
  proceedShort: 'Devam et',
  peopleFee: (size: number) => `${venue.people(size)}, hizmet dahil`,
  /** Under the view: a swipe moves to the next seat. */
  swipe: 'Yan koltuk için görüntüyü kaydır',
  compareOthers: 'Başka yerlerle karşılaştır',
  /** new, the handle of the sheet for screen readers */
  grow: 'Paneli büyüt',
  /** new */
  shrink: 'Paneli küçült',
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
export const step: Record<'seats' | 'standing', Record<Direction, [string, string?]>> = {
  seats: {
    left: ['Yan koltuk', 'sola'],
    forward: ['Öne', 'bir sıra'],
    back: ['Arkaya', 'bir sıra'],
    right: ['Yan koltuk', 'sağa'],
  },
  standing: {
    left: ['Sola'],
    forward: ['Öne'],
    back: ['Arkaya'],
    right: ['Sağa'],
  },
}

export const suggestions = {
  title: (size: number) => (size > 1 ? `${size} kişi, yan yana` : 'Tek kişilik öneriler'),
  sheet: 'Öneriler',
  close: 'Önerileri kapat',
  /** The title on a phone (docs/v1.2-design.md). */
  count: (n: number) => `Sana ${n} öneri`,
  choose: 'Bu yeri seç',
  /** new, a numbered label on the map for screen readers */
  marker: (n: number, section: string) => `Öneri ${n}: ${section}`,
}

/** "to it" and "it" for each section, written out: the endings follow the name. */
export const BLOCK_ENDINGS: Record<string, [to: string, it: string]> = {
  A: ["A Blok'a", "A Blok'u"],
  B: ["B Blok'a", "B Blok'u"],
  C: ["C Blok'a", "C Blok'u"],
  D: ["D Blok'a", "D Blok'u"],
  E: ["E Blok'a", "E Blok'u"],
  F: ["F Blok'a", "F Blok'u"],
  G: ["G Blok'a", "G Blok'u"],
  H: ["H Blok'a", "H Blok'u"],
  I: ["I Blok'a", "I Blok'u"],
  J: ["J Blok'a", "J Blok'u"],
  K: ["K Blok'a", "K Blok'u"],
  L: ["Sol Yan'a", "Sol Yan'ı"],
  R: ["Sağ Yan'a", "Sağ Yan'ı"],
}

export const compare = {
  title: 'Aynı an, farklı yerlerden',
  screen: 'Karşılaştırma',
  close: 'Kapat',
  current: 'Şu anki seçimin',
  base: 'Karşılaştırma buna göre',
  keep: 'Bununla kal',
  choose: 'Bunu seç',
  /** Over the two other places: with a selection, and without one. */
  others: (hasSelection: boolean) =>
    hasSelection ? 'Ya da bunlardan birine geç' : 'Diğer iki öneri',
  /** The button of another place. */
  moveTo: (section: string) => `${BLOCK_ENDINGS[section]![0]} geç`,
  pick: (section: string) => `${BLOCK_ENDINGS[section]![1]} seç`,
  standing: 'Ayakta',
  /** "Sıra 8, koltuk 11–12" */
  seats: (group: Group) =>
    group.pit ? null : `${venue.row(group.row.row)}, koltuk ${seatNumbers(group)}`,
  /** The first difference line: by ratingStep. */
  view: { 1: 'Daha iyi görüş', 0: 'Aynı görüş', [-1]: 'Daha zayıf görüş' } as Record<
    1 | 0 | -1,
    string
  >,
  /** The second one. A positive difference costs more than the reference. */
  price: (difference: number, amount: string) =>
    difference ? `${amount} daha ${difference > 0 ? 'pahalı' : 'uygun'}` : 'Aynı fiyat',
}

export const summary = {
  change: 'Yeri değiştir',
  title: 'Her şey tamam mı?',
  event: 'NOVA ECHO',
  when: '12 Haziran 2027, Cumartesi · Yamaç Açıkhava',
  /** new, for screen readers */
  hoursTitle: 'Gecenin saatleri',
  hours: [
    ['19.00', 'Kapılar'],
    ['20.00', 'Ön grup'],
    ['21.15', 'NOVA ECHO'],
    ['~23.00', 'Bitiş'],
  ],
  tickets: (size: number) => `${size} bilet`,
  fee: 'Hizmet bedeli',
  total: 'Toplam',
  complete: 'Demoyu tamamla',
  note: 'Ödeme alınmaz, gerçek bilet düzenlenmez.',
}

export const confirmation = {
  title: 'Artık ne göreceğini biliyorsun.',
  text: 'Bu bir tasarım demosu. Gerçek bir bilet düzenlenmedi, ödeme alınmadı.',
  restart: 'Baştan başla',
  /** new, the name of the ticket for screen readers */
  ticket: 'Demo bilet',
  event: 'NOVA ECHO',
  note: 'Demo bilet, girişte geçerli değildir',
  /** The label and value of each field on the ticket, under the place. */
  fields: [
    ['Tarih', '12 Haziran 2027'],
    ['Sahnede', '21.15'],
  ],
  /** The line under the name, and the names of the places' fields (the ticket of a phone). */
  when: '12 Haziran 2027 · Sahnede 21.15',
  place: { section: 'Blok', row: 'Sıra', seats: 'Koltuk' },
}
