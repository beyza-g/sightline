// Turkish strings from design/copy-tr.md that the shell and the stores need.

export const RIBBON = 'Bağımsız tasarım konsepti · Biletix ile bağlantılı değildir · Demo veriler'

export const toast = {
  movedForSize: (size: number, place: string) =>
    `${size} koltuk burada yan yana sığmadı, en yakın yere taşıdık: ${place}`,
  soldOut: (section: string) => `${section} tükendi. Yanındaki bloklarda yer var.`,
  standing: (isMobile: boolean) =>
    `Ayakta alanda duracağın noktaya ${isMobile ? 'dokun' : 'tıkla'}, oradan nasıl göründüğüne bak.`,
}
