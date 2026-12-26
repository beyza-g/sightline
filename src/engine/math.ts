// TECH-DEBT(ADR-6): degrees per radian, rounded as in the prototype.
export const DEG = 57.3
// TECH-DEBT(ADR-6): the map's arcPoints uses a different rounding.
export const ARC_DEG = 57.2958

export const clamp = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
// The curves of ADR-17, by GSAP's names: power2 is a cubic and power3 a quartic.
export const easeInOutPower3 = (t: number) =>
  t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2
export const easeOutPower2 = (t: number) => 1 - Math.pow(1 - t, 3)

export const prefersReducedMotion = (): boolean => {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/** 1450 -> "1.450 ₺" */
export const formatPrice = (n: number) =>
  String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.') + ' ₺'

/** Seeded random numbers in [0, 1): the same sequence on every load. */
export function createRandom(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
