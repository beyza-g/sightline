// What may draw the scene of the seat view in place of the 2D canvas. It sits behind that canvas,
// which then keeps only the outline drawing. src/renderer3d/ implements it.
import type { ViewCamera } from './shot'

export interface Backdrop {
  /** Goes behind the 2D canvas, in a box of the same size. */
  readonly canvas: HTMLCanvasElement
  /** Draws one picture for a box of this size, in CSS pixels. `phase` is that of the LED wall, 0 to 1. */
  draw(cam: ViewCamera, width: number, height: number, phase?: number): void
  /** The callback runs once, when the graphics context is gone. Nothing can be drawn after that. */
  onLost(callback: () => void): void
  dispose(): void
}
