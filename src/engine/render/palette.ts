// Every colour of the 2D renderers. The oracle reads venue-geometry.json, so the category colours
// stay there.

/** `rgb` is "r,g,b"; for colours whose alpha changes from frame to frame. */
export const withAlpha = (rgb: string, alpha: number) => `rgba(${rgb},${alpha})`

export const AMBER = '#FFB224' // the selected group, everywhere

/** Terrace rows by category: [even, odd]. */
export const TERRACE_COLORS: Record<string, [string, string]> = {
  1: ['#33426e', '#3e4f80'],
  2: ['#1a4a78', '#20598e'],
  3: ['#3a3478', '#473f8e'],
}

export const MAP = {
  night: '#040818',
  groundGlow: ['#16306e', '#0b1a42', '#050a1c'],
  trees: ['#061029', '#081432', '#0b1b40'],
  apron: '#0d1d49',
  pit: '#0A4BE0',
  pitHover: '#1660ff',
  stageFloor: ['#cfe4ff', '#4a86ff', '#1546b8'],
  stageFront: '#071233',
  screenFrame: '#02050f',
  roof: 'rgba(190,212,255,.55)',
  beam: '170,205,255',
  beamEnd: 'rgba(40,100,255,0)',
  stageGlow: ['rgba(80,140,255,.42)', 'rgba(10,40,160,0)'],
  crowd: 'rgba(3,12,48,.6)',
  crowdOpen: 'rgba(3,12,48,.72)',
  crowdLight: 'rgba(170,205,255,.6)',
  deskSide: '#050c24',
  deskTop: '#22366f',
  deskText: '#dbe6ff',
  sectionHover: '#fff',
  sideWall: '#0a1430',
  arcWall: '#0a1533',
  soldSide: '#16203e',
  soldRows: ['#141d38', '#18223f'],
  seatSold: 'rgba(5,10,30,.5)',
  seatSoldOut: 'rgba(140,155,195,.22)',
  wheelchair: '#0a1a4a',
  rowNumber: 'rgba(215,226,255,.85)',
  seatNumber: '#1a1200',
  selectionEdge: '#fff',
  pitHalo: 'rgba(255,178,36,.3)',
  cone: ['rgba(255,170,30,.34)', 'rgba(255,170,30,.05)'],
  ghost: 'rgba(255,214,140,.92)',
  ghostEdge: '#fff',
  ghostFailed: 'rgba(255,178,36,.25)',
  ghostFailedEdge: 'rgba(255,178,36,.9)',
  tooltip: '#fff',
  tooltipShadow: 'rgba(0,0,0,.4)',
  tooltipTitle: '#0b1020',
  tooltipDetail: '#4a5168',
  label: 'rgba(4,9,28,.88)',
  labelText: '#fff',
  labelOff: 'rgba(20,28,54,.9)',
  labelOffText: '#9aa6c6',
  labelOffEdge: 'rgba(150,165,200,.3)',
  pitLabel: '#A9CBFF',
} as const

export const VIEW = {
  sky: ['#02040c', '#071335', '#1b3f8f'],
  ground: '#02040b',
  stageGlow: ['rgba(60,120,255,.62)', 'rgba(20,70,220,.26)', 'rgba(0,20,90,0)'],
  body: '#03071a',
  terrace: '#050b22',
  stageSide: '#0a2a86',
  stageHeader: '#081c5c',
  stageFloor: ['#8fc3ff', '#2f6cf2', '#071c58'],
  stageBase: '#040a1f',
  stageEdge: '#3f7dff',
  beam: ['rgba(205,228,255,.34)', 'rgba(80,140,255,0)'],
  lamp: ['rgba(240,248,255,.95)', 'rgba(140,190,255,.5)', 'rgba(40,90,255,0)'],
  sideBeam: ['rgba(120,170,255,.34)', 'rgba(60,110,255,0)'],
  riser: '#06143c',
  monitor: '#030816',
  tower: 'rgba(6,14,40,.86)',
  truss: 'rgba(150,190,255,.62)',
  screenFrame: '#02050f',
  screenSide: '#0a1430',
  screenGlow: ['rgba(70,130,255,.2)', 'rgba(0,30,120,0)'],
  screenBack: 'rgba(110,150,230,.32)',
  // Sound desk boxes: [front, side, top].
  deskConsole: ['#050b20', '#040918', '#0a1840'],
  deskCanopy: ['#0a1533', '#070f28', '#101f4c'],
  deskUnder: '#02050f',
  deskPost: '#0b1a44',
  deskEdge: 'rgba(120,170,255,.75)',
  canopyEdge: 'rgba(120,170,255,.5)',
  haze: 'rgba(20,50,140,0)',
  hazeMiddle: '38,84,200',
  vignette: ['rgba(1,3,12,0)', 'rgba(1,3,12,.62)'],
  line: 'rgba(255,255,255,.92)',
  lineFaint: 'rgba(255,255,255,.5)',
  lineShadow: 'rgba(0,10,50,.8)',
} as const

/** The inset with the sight cone. */
export const PLAN = {
  section: 'rgba(160,190,255,.26)',
  ownSection: 'rgba(255,255,255,.55)',
  pit: 'rgba(2,77,223,.75)',
  desk: 'rgba(255,255,255,.35)',
  stage: '#fff',
  cone: 'rgba(255,178,36,.38)',
  dotEdge: '#0a0f22',
} as const

/** The drawn band. */
export const FIGURE = { glow: '#bfe0ff', outline: '#d6ecff', body: '#050a1a' } as const

/** The picture on the side screens. */
export const FEED = {
  background: ['#f2f9ff', '#8fc0ff', '#1f5cf0', '#06195c'],
  rimGlow: '#e9f5ff',
  rim: '#cfe6ff',
  shadow: '#071548',
  singer: '#040b26',
  ledLine: 'rgba(2,8,30,.14)',
} as const

// v2 (docs/v2-visual-spec.md §3). Nothing draws with these yet.

/** 2D has no tone mapping, so saturation and contrast (spec §5) go into the colour itself. */
export function grade(hex: string, saturation = 1.05, contrast = 1.08) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const luma = 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!
  const channels = rgb.map((value) => {
    const saturated = luma + (value - luma) * saturation
    const graded = (saturated - 0.5) * contrast + 0.5
    return Math.round(Math.min(1, Math.max(0, graded)) * 255)
      .toString(16)
      .padStart(2, '0')
  })
  return `#${channels.join('')}`
}

/** As written in the spec. */
export const SPEC = {
  background: '#080D19',
  shadow: '#101827',
  surface: '#202B3B',
  concrete: '#697386',
  stageFloor: '#171B24',
  led: '#073E9E',
  keyLight: '#FFF0D6',
  beamBlue: '#287BFF',
  beamCyan: '#56D9F5',
  beamAmber: '#FFB224',
  magenta: '#D65B9D',
  haze: '#9EACC7',
  crowd: '#090D16',
  crowdLight: '#8E8290',
  category1: '#E9E5DC',
  category2: '#71C8DB',
  category3: '#A99ACF',
  standing: '#347BFA',
  accessible: '#83C7B2',
  selected: '#FFB224',
  sold: '#394354',
} as const

/** What the 2D renderers draw. */
export const NIGHT = {
  ...(Object.fromEntries(Object.entries(SPEC).map(([name, hex]) => [name, grade(hex)])) as Record<
    keyof typeof SPEC,
    string
  >),
  // The background tones are not graded: the contrast step would turn the navy near-black.
  background: SPEC.background,
  shadow: SPEC.shadow,
}
