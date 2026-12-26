// Every colour of the 2D renderers. The oracle reads venue-geometry.json, so the category colours
// stay there.

/** `rgb` is "r,g,b"; for colours whose alpha changes from frame to frame. */
export const withAlpha = (rgb: string, alpha: number) => `rgba(${rgb},${alpha})`

export const AMBER = '#FFB224' // the selected group, everywhere

// v2 (docs/v2-visual-spec.md §3). The map draws with these; the seat view follows in session 3.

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

/** Seats and labels by category. The geometry keeps v1's colours, which the oracle reads. */
export const CATEGORY_COLORS: Record<string, string> = {
  1: NIGHT.category1,
  2: NIGHT.category2,
  3: NIGHT.category3,
}

/** Terrace rows by category: [even, odd]. Dark concrete with a hint of the category. */
export const TERRACE_COLORS: Record<string, [string, string]> = {
  1: ['#2a3140', '#323a4b'],
  2: ['#1e3240', '#253c4b'],
  3: ['#2d2b42', '#36334e'],
}

export const MAP = {
  groundGlow: ['#1d2a48', NIGHT.background],
  concourse: NIGHT.shadow,
  // Foliage, "r,g,b": [shade, light]. Close to the ground, so the trees stay in the background.
  trees: [
    ['6,11,20', '18,30,44'],
    ['7,13,23', '21,35,50'],
    ['9,16,27', '25,41,56'],
  ],
  apron: '#141c2c',
  pit: ['#3f74d8', '#1d459c', '#12295f'],
  pitHover: ['#5a8cf0', '#2a5ac2', '#1a3a80'],
  // The stage floor is charcoal; the warm key light makes a pool on it.
  stageFloor: ['#f3dcb6', '#c99a68', '#54443f', NIGHT.stageFloor],
  stageFront: '#0c1019',
  screenFrame: '#05080f',
  roof: 'rgba(196,204,220,.6)',
  // Regrades the stage photo: LED blue, with warm white in the middle.
  ledTint: '#5f8fee',
  ledKey: ['rgba(255,236,206,.8)', 'rgba(255,206,150,.22)', 'rgba(7,62,158,0)'],
  // "r,g,b" of the beams, from left to right.
  beams: {
    blue: '40,123,255',
    cyan: '86,217,245',
    amber: '255,178,36',
    magenta: '214,91,157',
    key: '255,240,214',
  },
  stageGlow: ['rgba(255,214,160,.13)', 'rgba(60,110,230,.13)', 'rgba(8,13,25,0)'],
  haze: ['rgba(158,172,199,.2)', 'rgba(158,172,199,0)'],
  lamp: ['rgba(255,226,170,1)', 'rgba(255,170,76,.5)', 'rgba(255,140,40,0)'],
  crowd: 'rgba(9,13,22,.72)',
  crowdOpen: 'rgba(9,13,22,.8)',
  crowdLight: 'rgba(176,186,214,.62)',
  deskSide: '#0d131f',
  deskTop: '#2b3546',
  deskEdge: '#697386',
  deskLight: 'rgba(255,196,116,.85)',
  deskText: '#e6ebf5',
  sectionHover: '#fff',
  wall: ['#1c2534', '#0b111d'],
  wallEdge: 'rgba(158,172,199,.34)',
  stepEdge: 'rgba(255,232,200,.2)',
  stairs: '#1a2230',
  stairEdge: 'rgba(255,214,160,.38)',
  soldRows: ['#191f2b', '#1f2633'],
  seatShadow: 'rgba(4,7,14,.6)',
  seatSeam: 'rgba(8,13,25,.6)',
  seatLight: 'rgba(255,255,255,.55)',
  // Sold: the folded seat is charcoal, and its edge is what reads against the terrace.
  seatSold: NIGHT.sold,
  seatSoldEdge: '#8f9aad',
  accessible: NIGHT.accessible,
  wheelchair: '#0c1a33',
  rowNumber: 'rgba(226,232,244,.88)',
  seatNumber: '#1a1200',
  selectionEdge: '#fff',
  selectionOutline: NIGHT.background,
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
  label: 'rgba(8,13,25,.88)',
  labelText: '#fff',
  labelOff: 'rgba(26,33,46,.92)',
  labelOffText: '#a7b0c2',
  labelOffEdge: 'rgba(158,172,199,.34)',
  pitLabel: '#a9cbff',
} as const

/** Vignette and grain, over the picture and under the labels (spec §5). */
export const POST = { vignette: ['rgba(4,7,14,0)', 'rgba(4,7,14,.36)'], grain: 0.025 } as const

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
