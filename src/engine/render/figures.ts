import { makeCanvas } from '../images'
import { FIGURE } from './palette'

export type FigureKind = 'sing' | 'gtr' | 'bass' | 'drum'

// Band members are drawn, not photographed: the stage photo has no performers on it.
// Coordinates are fractions of the body height, y up, feet at 0.
export function drawFigureSprite(kind: FigureKind, height: number) {
  const canvas = makeCanvas(height * 1.1, height * 1.12)
  const ctx = canvas.getContext('2d')!
  // Painted twice: a glowing pale outline first, then the dark body slightly smaller on top.
  const paint = (col: string, grow: number) => {
    ctx.save()
    ctx.translate(height * 0.5, height * 1.06)
    ctx.scale(height, -height)
    ctx.fillStyle = col
    ctx.strokeStyle = col
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const L = (w: number, ...p: number[]) => {
      ctx.lineWidth = w + grow
      ctx.beginPath()
      ctx.moveTo(p[0]!, p[1]!)
      for (let i = 2; i < p.length; i += 2) {
        ctx.lineTo(p[i]!, p[i + 1]!)
      }
      ctx.stroke()
    }
    const E = (a: number, b: number, rx: number, ry: number, r?: number) => {
      ctx.beginPath()
      ctx.ellipse(a, b, rx + grow / 2, ry + grow / 2, r || 0, 0, 7)
      ctx.fill()
    }
    const T = (...p: number[]) => {
      ctx.beginPath()
      ctx.moveTo(p[0]!, p[1]!)
      for (let i = 2; i < p.length; i += 2) {
        ctx.lineTo(p[i]!, p[i + 1]!)
      }
      ctx.closePath()
      ctx.fill()
      ctx.lineWidth = 0.02 + grow
      ctx.stroke()
    }
    if (kind === 'drum') {
      E(0, 0.8, 0.055, 0.07)
      T(-0.1, 0.68, 0.1, 0.68, 0.08, 0.4, -0.08, 0.4)
      L(0.05, -0.1, 0.66, -0.24, 0.55, -0.14, 0.72)
      L(0.05, 0.1, 0.66, 0.26, 0.58, 0.2, 0.8)
      E(0, 0.22, 0.19, 0.19)
      E(-0.3, 0.36, 0.12, 0.08)
      E(0.3, 0.36, 0.12, 0.08)
      L(0.012, -0.42, 0.0, -0.42, 0.62)
      L(0.012, 0.42, 0.0, 0.42, 0.66)
      E(-0.42, 0.62, 0.13, 0.012, 0.15)
      E(0.42, 0.66, 0.13, 0.012, -0.15)
    } else {
      E(0.0, 0.925, 0.052, 0.068)
      L(0.05, 0, 0.87, 0, 0.82)
      T(-0.105, 0.81, 0.105, 0.81, 0.08, 0.5, -0.08, 0.5)
      if (kind === 'sing') {
        E(0.0, 0.94, 0.066, 0.07)
        L(0.075, -0.045, 0.5, -0.085, 0.26, -0.1, 0.03)
        L(0.075, 0.045, 0.5, 0.1, 0.27, 0.13, 0.03)
        L(0.055, -0.12, 0.03, -0.09, 0.03)
        L(0.055, 0.13, 0.03, 0.17, 0.03)
        L(0.05, -0.1, 0.79, -0.19, 0.68, -0.06, 0.82)
        L(0.018, -0.06, 0.82, -0.035, 0.885)
        L(0.05, 0.1, 0.79, 0.24, 0.86, 0.31, 1.0)
      } else {
        const m = kind === 'bass' ? -1 : 1
        L(0.075, -0.045, 0.5, -0.1, 0.25, -0.12, 0.03)
        L(0.075, 0.045, 0.5, 0.09, 0.25, 0.12, 0.03)
        L(0.05, -0.1 * m, 0.78, -0.2 * m, 0.62, -0.04 * m, 0.56)
        L(0.05, 0.1 * m, 0.78, 0.22 * m, 0.68, 0.24 * m, 0.7)
        E(-0.05 * m, 0.56, 0.12, 0.085, 0.25 * m)
        L(0.028, 0, 0.58, 0.33 * m, 0.75)
      }
    }
    ctx.restore()
  }
  ctx.save()
  ctx.shadowColor = FIGURE.glow
  ctx.shadowBlur = height * 0.03
  paint(FIGURE.outline, 0.008)
  ctx.restore()
  paint(FIGURE.body, -0.004)
  return canvas
}

/** The four figures, drawn on first use and then reused in every view. */
export function createBandFigures() {
  let cache: Record<FigureKind, HTMLCanvasElement> | null = null
  return () =>
    cache ||
    (cache = {
      sing: drawFigureSprite('sing', 420),
      gtr: drawFigureSprite('gtr', 300),
      bass: drawFigureSprite('bass', 300),
      drum: drawFigureSprite('drum', 300),
    })
}
