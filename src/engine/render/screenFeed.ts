import { makeCanvas } from '../images'
import { FEED } from './palette'

// The "live feed" on both side screens: a drawn singer in profile on a blue glow, with faint LED lines.
export function drawScreenFeed(haze?: CanvasImageSource) {
  const canvas = makeCanvas(620, 660)
  const ctx = canvas.getContext('2d')!
  const glow = ctx.createRadialGradient(360, 210, 20, 320, 300, 520)
  glow.addColorStop(0, FEED.background[0])
  glow.addColorStop(0.3, FEED.background[1])
  glow.addColorStop(0.65, FEED.background[2])
  glow.addColorStop(1, FEED.background[3])
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 620, 660)
  if (haze) {
    ctx.globalCompositeOperation = 'soft-light'
    ctx.drawImage(haze, 0, 0, 620, 660)
    ctx.globalCompositeOperation = 'source-over'
  }
  const singer = () => {
    ctx.beginPath()
    ctx.moveTo(40, 660)
    ctx.bezierCurveTo(60, 520, 140, 452, 232, 424)
    ctx.bezierCurveTo(254, 414, 256, 384, 248, 352)
    ctx.bezierCurveTo(196, 312, 186, 214, 230, 162)
    ctx.bezierCurveTo(268, 112, 350, 104, 390, 148)
    ctx.bezierCurveTo(406, 168, 411, 196, 406, 216)
    ctx.lineTo(426, 258)
    ctx.bezierCurveTo(428, 268, 414, 273, 406, 275)
    ctx.lineTo(410, 288)
    ctx.lineTo(399, 296)
    ctx.lineTo(406, 310)
    ctx.bezierCurveTo(410, 331, 399, 353, 372, 357)
    ctx.bezierCurveTo(352, 360, 345, 368, 345, 386)
    ctx.bezierCurveTo(350, 420, 404, 438, 452, 470)
    ctx.bezierCurveTo(508, 506, 524, 585, 532, 660)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(442, 300, 24, 21, 0.5, 0, 7)
    ctx.fill()
    ctx.lineCap = 'round'
    ctx.lineWidth = 24
    ctx.beginPath()
    ctx.moveTo(452, 308)
    ctx.lineTo(506, 356)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(486, 346, 36, 31, 0.7, 0, 7)
    ctx.fill()
    ctx.lineWidth = 62
    ctx.beginPath()
    ctx.moveTo(496, 366)
    ctx.quadraticCurveTo(560, 500, 520, 640)
    ctx.stroke()
  }
  ctx.save()
  ctx.shadowColor = FEED.rimGlow
  ctx.shadowBlur = 30
  ctx.fillStyle = FEED.rim
  ctx.strokeStyle = FEED.rim
  singer()
  ctx.restore()
  ctx.save()
  ctx.translate(-5, 5)
  ctx.shadowColor = FEED.shadow
  ctx.shadowBlur = 8
  ctx.fillStyle = FEED.singer
  ctx.strokeStyle = FEED.singer
  singer()
  ctx.restore()
  ctx.fillStyle = FEED.ledLine
  for (let i = 0; i < 660; i += 4) {
    ctx.fillRect(0, i, 620, 1)
  }
  for (let i = 62; i < 620; i += 62) {
    ctx.fillRect(i, 0, 1, 660)
  }
  return canvas
}
