import { beforeEach, expect, it, vi } from 'vitest'

import vercel from '../../vercel.json'
import { loadCode, loadPart, missing, onLoaded, onMissing, page, retry } from '../missingCode'

const open = vi.spyOn(page, 'open')
beforeEach(() => {
  sessionStorage.clear()
  missing.value = null
  open.mockReset()
})

it('opens the page again once, then shows the message', () => {
  onMissing('/ozet', '/ozet')
  expect(open).toHaveBeenCalledExactlyOnceWith('/ozet')
  expect(missing.value).toBeNull()

  onMissing('/ozet', '/ozet')
  expect(open).toHaveBeenCalledOnce()
  expect(missing.value).toBe('/ozet')

  retry()
  expect(open).toHaveBeenCalledTimes(2)
})

it('counts each thing by itself, and starts again after it loaded', () => {
  onMissing('/ozet')
  onMissing('/onay')
  expect(open).toHaveBeenCalledTimes(2)

  onLoaded('/onay')
  onMissing('/onay')
  expect(open).toHaveBeenCalledTimes(3)
  onMissing('/ozet')
  expect(open).toHaveBeenCalledTimes(3)
})

it('only shows the message offline, and the button waits for a connection', () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  onMissing('/ozet', '/ozet')
  expect(missing.value).toBe('/ozet')
  retry()
  expect(open).not.toHaveBeenCalled()

  online.mockReturnValue(true)
  retry()
  expect(open).toHaveBeenCalledExactlyOnceWith('/ozet')
  online.mockRestore()
})

it('never opens the page again when it cannot remember that', () => {
  const blocked = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  onMissing('/ozet', '/ozet')
  expect(open).not.toHaveBeenCalled()
  expect(missing.value).toBe('/ozet')
  blocked.mockRestore()
})

it('tries a file twice, but not a stylesheet', async () => {
  const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('stopped'))
  load.mockResolvedValue('code')
  await expect(loadCode(load)).resolves.toBe('code')
  expect(load).toHaveBeenCalledTimes(2)

  const style = vi.fn<() => Promise<string>>()
  style.mockRejectedValue(new Error('Unable to preload CSS for /assets/a.css'))
  await expect(loadCode(style)).rejects.toThrow('CSS')
  expect(style).toHaveBeenCalledOnce()
})

it('does nothing for a file that stopped because the visitor leaves', async () => {
  const load = vi.fn<() => Promise<string>>().mockImplementation(() => {
    window.dispatchEvent(new Event('beforeunload'))
    return Promise.reject(new Error('stopped'))
  })
  await expect(loadCode(load)).rejects.toThrow('stopped')
  onMissing('/ozet')
  expect(load).toHaveBeenCalledOnce()
  expect(open).not.toHaveBeenCalled()
  expect(missing.value).toBeNull()

  // The visitor stayed: the next one counts again.
  await expect(loadCode(() => Promise.resolve(1))).resolves.toBe(1)
  onMissing('/ozet')
  expect(open).toHaveBeenCalledOnce()
})

it('handles a part of a screen, unless the visitor has gone on', async () => {
  await expect(loadPart('journey', () => Promise.resolve(1))).resolves.toBe(1)
  const gone = () => Promise.reject(new Error('gone'))
  await expect(loadPart('journey', gone)).rejects.toThrow('gone')
  expect(open).toHaveBeenCalledOnce()

  const late = loadPart('scroll', gone)
  history.pushState(null, '', '/mekan')
  await expect(late).rejects.toThrow('gone')
  expect(open).toHaveBeenCalledOnce()
})

it('the host sends index.html for the addresses of pages, and not for a missing file', () => {
  const [rule] = vercel.rewrites
  const isPage = (path: string) => new RegExp(`^${rule!.source}$`).test(path)
  for (const path of ['/', '/mekan', '/ozet', '/onay', '/yok/boyle'])
    expect(isPage(path)).toBe(true)
  for (const path of ['/assets/SummaryView-1.js', '/assets/a/b.css']) {
    expect(isPage(path)).toBe(false)
  }
})
