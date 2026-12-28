// Every colour of the 2D renderers. The oracle reads venue-geometry.json, so the category colours
// stay there.

/** `rgb` is "r,g,b"; for colours whose alpha changes from frame to frame. */
export const withAlpha = (rgb: string, alpha: number) => `rgba(${rgb},${alpha})`

export const AMBER = '#FFB224' // the selected group, everywhere

// v2 (docs/v2-visual-spec.md §3). Every 2D renderer draws with these.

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
  accessible: '#83C7B2',
  selected: '#FFB224',
  sold: '#394354',
} as const

/** The brand's colours (ADR-21). Final values, so they are drawn as written, not graded. */
export const BRAND = {
  mapGround: '#070b1b',
  category1: '#f6f1e4',
  category2: '#56cbe3',
  category3: '#b79cf0',
  standing: '#5b90ff',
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
  1: BRAND.category1,
  2: BRAND.category2,
  3: BRAND.category3,
}

/** Terrace rows by category: [even, odd]. Dark concrete with a hint of the category. */
export const TERRACE_COLORS: Record<string, [string, string]> = {
  1: ['#2a3140', '#323a4b'],
  2: ['#1e3240', '#253c4b'],
  3: ['#2d2b42', '#36334e'],
}

export const MAP = {
  groundGlow: ['#1d2a48', BRAND.mapGround],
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
  // "r,g,b" of the beams, from left to right.
  beams: {
    blue: '40,123,255',
    cyan: '86,217,245',
    amber: '255,178,36',
    magenta: '214,91,157',
    key: '255,240,214',
  },
  stageGlow: ['rgba(255,214,160,.13)', 'rgba(60,110,230,.13)', 'rgba(7,11,27,0)'],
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
  selectionOutline: BRAND.mapGround,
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
  label: 'rgba(7,11,27,.88)',
  labelText: '#fff',
  labelOff: 'rgba(26,33,46,.92)',
  labelOffText: '#a7b0c2',
  labelOffEdge: 'rgba(158,172,199,.34)',
  pitLabel: '#a9cbff',
} as const

/** Vignette and grain, over the picture and under the labels (spec §5). */
export const POST = { vignette: ['rgba(4,7,14,0)', 'rgba(4,7,14,.36)'], grain: 0.025 } as const

/** The light of the show, for the seat view and the map. Beams are [r, g, b]. */
export const LIGHT = {
  beams: {
    blue: [40, 123, 255],
    cyan: [86, 217, 245],
    amber: [255, 158, 44],
    magenta: [214, 91, 157],
    key: [255, 232, 200],
  },
  coolHaze: [122, 154, 214],
  warmHaze: [255, 206, 150],
  lamp: [
    'rgba(255,246,226,1)',
    'rgba(255,206,130,.55)',
    'rgba(255,160,70,.12)',
    'rgba(255,140,40,0)',
  ],
  /** Small lamps in the venue and on the hills. Not added up, so they also fit a separate layer. */
  practical: ['rgba(255,214,150,.95)', 'rgba(255,166,80,.34)', 'rgba(255,140,50,0)'],
  phone: ['rgba(214,230,255,.75)', 'rgba(150,186,255,.2)', 'rgba(120,160,255,0)'],
  key: [
    'rgba(255,220,174,.5)',
    'rgba(255,172,100,.2)',
    'rgba(120,100,160,.07)',
    'rgba(20,50,140,0)',
  ],
  spill: ['rgba(74,118,214,.5)', 'rgba(38,74,164,.3)', 'rgba(20,42,104,.12)', 'rgba(8,13,25,0)'],
  screenSpill: ['rgba(60,120,255,.2)', 'rgba(30,70,190,.07)', 'rgba(0,20,90,0)'],
} as const

/** The pictures on the LED wall and the side screens. */
export const LED = {
  // [r, g, b]. All of them are darker than the key light on the stage floor.
  fields: { deep: [7, 27, 76], blue: [16, 55, 130], cyan: [26, 90, 128], magenta: [92, 42, 104] },
  grid: 'rgba(3,8,24,.12)',
  feedRim: 'rgba(255,214,160,.9)',
} as const

export const VIEW = {
  sky: ['#05080f', NIGHT.background, '#141f3a'],
  ground: ['#0c1424', '#04060c'],
  body: '#070b14',
  terrace: '#0b111e',
  stageSide: ['#1d3f86', '#0c1322'],
  stageHeader: '#0a1020',
  // From the wall to the front edge.
  stageFloor: ['#7ea4ea', '#5b6fa8', '#5a4a4c', '#2a2429'],
  stageBase: '#080c16',
  stageEdge: '#f0c691',
  riser: ['#121929', '#0b101c', '#2c3346'], // [front, side, top]
  monitor: '#070a12',
  tower: 'rgba(12,17,28,.86)',
  truss: 'rgba(150,160,184,.62)',
  trussEdge: 'rgba(236,206,166,.72)',
  screenFrame: '#04070d',
  screenSide: '#141c2c',
  screenBack: 'rgba(158,172,199,.32)',
  // Sound desk boxes: [front, side, top]. Their front is the back of the desk, away from the stage.
  deskConsole: ['#1c2534', '#131a28', '#33405a'],
  deskCanopy: ['#202a3b', '#161e2d', '#3a475f'],
  deskFoot: '#0a0f1a',
  deskUnder: '#0a0e17',
  deskDim: 'rgba(12,18,32,.42)',
  deskPost: '#2b3546',
  deskSeam: 'rgba(8,13,25,.7)',
  deskEdge: 'rgba(255,214,160,.8)',
  canopyEdge: 'rgba(216,204,190,.62)',
  deskLight: 'rgba(255,196,116,.9)',
  phone: '#e9f1ff',
  // Over the crowd, by the distance from the stage: in its light, half lit, in the dark.
  crowdShade: ['rgba(70,104,190,.2)', 'rgba(20,32,62,.22)', 'rgba(6,9,16,.26)'],
  haze: '120,142,190', // "r,g,b"
  foreground: ['rgba(4,7,13,0)', 'rgba(4,7,13,.72)'],
  line: 'rgba(255,255,255,.92)',
  lineFaint: 'rgba(255,255,255,.5)',
  lineShadow: 'rgba(0,10,50,.8)',
} as const

/** The solid parts of the 3D seat view. The rest of it uses VIEW, LIGHT and LED. */
export const SCENE = {
  // The dark inside of a truss, and its bars: diagonals and corners, away from and near the light.
  trussCore: '#0c111c',
  truss: '#636b80',
  trussEdge: '#a8957c',
  roofBar: '#8d7d68',
  roofEdge: '#b9a285',
  // The steps of the terraces: [floor, front]. Nearly as dark as VIEW.terrace.
  steps: ['#101828', '#0a0f1a'],
  stepsAisle: ['#151f33', '#0c1220'],
  lampBody: '#0a0d15',
  canopyEdge: '#857d74',
  deskEdge: '#cbab81',
  deskLight: '#e6b069',
  screenGrid: '#39435a',
  // Light on the edge of a head: [near the stage, far from it].
  rim: ['#ffd9a8', '#e0a87c'],
} as const

/** The inset with the sight cone. */
export const PLAN = {
  section: 'rgba(158,172,199,.3)',
  ownSection: 'rgba(246,241,228,.72)',
  pit: 'rgba(91,144,255,.62)',
  desk: 'rgba(158,172,199,.55)',
  stage: NIGHT.keyLight,
  screens: '#8fb2ff',
  cone: 'rgba(255,178,36,.36)',
  dotEdge: BRAND.mapGround,
} as const
