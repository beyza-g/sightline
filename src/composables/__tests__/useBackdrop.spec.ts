// When the 3D code is loaded, and every way in which the view stays in 2D.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { VenueEngine } from '@/engine'

const create = vi.hoisted(() => ({ backdrop: vi.fn<() => unknown>(), loads: 0 }))
vi.mock('@/renderer3d', () => {
  create.loads++
  return { createBackdrop: create.backdrop }
})

let idle: (() => void)[] = []
let imagesReady = () => {}
let matching: string[] = []
let changes: (() => void)[] = []
let lose = () => {}
let gpu: string | null = 'ANGLE (Apple M4)'

const engine = {
  whenReady: (callback: () => void) => (imagesReady = callback),
} as unknown as VenueEngine
const flush = () => new Promise((done) => setTimeout(done))
const runIdle = async () => {
  idle.splice(0).forEach((callback) => callback())
  await flush()
}

beforeEach(() => {
  vi.resetModules()
  create.loads = 0
  create.backdrop.mockReset().mockImplementation(() => ({
    onLost: (callback: () => void) => (lose = callback),
  }))
  idle = []
  matching = []
  changes = []
  gpu = 'ANGLE (Apple M4)'
  history.replaceState(null, '', '/mekan?render=3d')
  vi.stubGlobal('requestIdleCallback', (callback: () => void) => idle.push(callback))
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return matching.includes(query)
    },
    addEventListener: (_: string, listener: () => void) => changes.push(listener),
  }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () =>
      (gpu
        ? { getExtension: () => null, getParameter: () => gpu, RENDERER: 0 }
        : null) as unknown as null,
  )
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  history.replaceState(null, '', '/')
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

async function start() {
  const module = await import('../useBackdrop')
  const done = module.prepareBackdrop(engine)
  return { ...module, done }
}
async function finish() {
  imagesReady()
  await flush()
  await runIdle()
  await runIdle()
}

describe('prepareBackdrop', () => {
  it('loads and builds without a selection, after the pictures and only when idle', async () => {
    const { backdrop } = await start()
    await flush()
    expect(idle).toHaveLength(0)
    imagesReady()
    await flush()
    expect(create.loads).toBe(0)
    await runIdle()
    expect(create.loads).toBe(1)
    expect(create.backdrop).not.toHaveBeenCalled()
    await runIdle()
    expect(create.backdrop).toHaveBeenCalledTimes(1)
    expect(backdrop.value).not.toBeNull()
  })

  it('is off by default', async () => {
    history.replaceState(null, '', '/mekan')
    const { backdrop } = await start()
    await finish()
    expect(create.loads).toBe(0)
    expect(backdrop.value).toBeNull()
  })

  it.each(['(prefers-reduced-motion: reduce)', '(pointer: coarse)', '(max-width: 760px)'])(
    'loads nothing for %s',
    async (query) => {
      matching = [query]
      await start()
      await finish()
      expect(create.loads).toBe(0)
    },
  )

  it('loads nothing for a visitor who saves data', async () => {
    vi.stubGlobal('navigator', { connection: { saveData: true } })
    await start()
    await finish()
    expect(create.loads).toBe(0)
  })

  it.each([null, 'ANGLE (Google, Vulkan (SwiftShader Device))', 'llvmpipe (LLVM 17)'])(
    'loads nothing when WebGL2 is %s',
    async (name) => {
      gpu = name
      await start()
      await finish()
      expect(create.loads).toBe(0)
    },
  )

  it('stays in 2D when the scene cannot be built', async () => {
    create.backdrop.mockImplementation(() => {
      throw new Error('no context')
    })
    const { backdrop, done } = await start()
    await finish()
    await expect(done).resolves.toBeUndefined()
    expect(backdrop.value).toBeNull()
  })

  it('goes back to 2D when the context is lost', async () => {
    const { backdrop } = await start()
    await finish()
    expect(backdrop.value).not.toBeNull()
    lose()
    expect(backdrop.value).toBeNull()
  })

  it('is 2D while the window is narrow', async () => {
    const { backdrop } = await start()
    await finish()
    matching = ['(max-width: 760px)']
    changes.forEach((change) => change())
    expect(backdrop.value).toBeNull()
    matching = []
    changes.forEach((change) => change())
    expect(backdrop.value).not.toBeNull()
  })
})
