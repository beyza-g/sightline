import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'

import { usePreparedView } from '../usePreparedView'

const steps = [vi.fn<() => void>(), vi.fn<() => void>(), vi.fn<() => void>()]
let ready: (() => void)[] = []
vi.mock('../useEngine', () => ({
  useEngine: () => ({ prepareView: steps, whenReady: (done: () => void) => ready.push(done) }),
}))
const made = () => steps.filter((step) => step.mock.calls.length).length

let idle: IdleRequestCallback[] = []
const rest = (free: number) =>
  idle.splice(0).forEach((callback) => callback({ didTimeout: false, timeRemaining: () => free }))

beforeEach(() => {
  ready = []
  idle = []
  steps.forEach((step) => step.mockClear())
  vi.stubGlobal('requestIdleCallback', (callback: IdleRequestCallback) => idle.push(callback))
  vi.stubGlobal('cancelIdleCallback', () => (idle = []))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('makes one picture in each free moment of an open section', async () => {
  const open = ref(false)
  const scope = effectScope()
  scope.run(() => usePreparedView(() => open.value))
  expect(ready).toHaveLength(0)
  open.value = true
  await nextTick()
  ready.forEach((done) => done())
  rest(8) // the map is moving
  expect(made()).toBe(0)
  rest(45)
  expect(made()).toBe(1)
  rest(45)
  rest(45)
  expect(made()).toBe(3)
  expect(idle).toHaveLength(0)
  scope.stop()
})

it('stops when the section closes, and with the page', async () => {
  const open = ref(true)
  const scope = effectScope()
  scope.run(() => usePreparedView(() => open.value))
  ready.forEach((done) => done())
  rest(45)
  open.value = false
  await nextTick()
  rest(45)
  expect(made()).toBe(1)
  open.value = true
  await nextTick()
  scope.stop()
  ready.forEach((done) => done())
  rest(45)
  expect(made()).toBe(1)
})

it('waits for the end of the fly-in without idle callbacks', () => {
  vi.stubGlobal('requestIdleCallback', undefined)
  vi.useFakeTimers()
  const scope = effectScope()
  scope.run(() => usePreparedView(() => true))
  ready.forEach((done) => done())
  vi.advanceTimersByTime(900)
  expect(made()).toBe(0)
  vi.advanceTimersByTime(400)
  expect(made()).toBe(3)
  scope.stop()
})
