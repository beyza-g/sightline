// The numbers of the 3D go/no-go table (docs/plan-v2.md §2, ADR-16), on this Mac's GPU. About a
// minute. Start `npm run dev`, close other heavy programs, then:
//   node scripts/measure-3d.mjs [url]
//
// Every animation frame callback is timed: CPU with performance.now(), GPU with a timer query on
// each WebGL context. GPU work of the 2D canvases is not in the queries. The timers count work that
// overlaps twice, so with two canvases or several passes their sum is an upper limit. The
// throughput is the time that a frame really takes when frames are drawn without a pause.
// Memory is the JS heap after a collection, and the GPU process as macOS counts it (footprint).
import { chromium } from '@playwright/test'
import { execSync } from 'node:child_process'
import process from 'node:process'

const BASE = process.argv[2] ?? 'http://localhost:5173'
const EMPTY = '/e2e/visual/index.html'
const DRAWS = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']

/** Runs in the page, before its own code. */
function instrument(draws) {
  const contexts = []
  const frames = []
  window.__m = { contexts, frames, on: false, disjoint: 0, drawn: false }
  const getContext = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const gl = getContext.call(this, type, ...rest)
    if (type !== 'webgl2' || !gl || gl.__seen) return gl
    gl.__seen = true
    const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const entry = { gl, timer, drew: false, calls: 0 }
    contexts.push(entry)
    for (const name of draws) {
      const original = gl[name].bind(gl)
      gl[name] = (...args) => {
        original(...args)
        entry.drew = window.__m.drawn = true
        entry.calls++
      }
    }
    return gl
  }

  const request = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (callback) =>
    request((now) => {
      if (!window.__m.on) return callback(now)
      const queries = contexts.map((entry) => {
        entry.drew = false
        entry.calls = 0
        const query = entry.gl.createQuery()
        entry.gl.beginQuery(entry.timer.TIME_ELAPSED_EXT, query)
        return { entry, query }
      })
      const start = performance.now()
      callback(now)
      const cpu = performance.now() - start
      // The map and the panel have a callback each in the same frame.
      let frame = frames.at(-1)
      if (frame?.now !== now) {
        frame = { now, cpu: 0, view: 0, gpu: 0, calls: 0, drew: 0, pending: 0 }
        frames.push(frame)
      }
      frame.cpu += cpu
      let drew = false
      for (const { entry, query } of queries) {
        const { gl, timer } = entry
        gl.endQuery(timer.TIME_ELAPSED_EXT)
        if (!entry.drew) {
          gl.deleteQuery(query)
          continue
        }
        drew = true
        frame.drew++
        frame.calls += entry.calls
        frame.pending++
        const poll = () => {
          if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return setTimeout(poll, 20)
          if (gl.getParameter(timer.GPU_DISJOINT_EXT)) window.__m.disjoint++
          frame.gpu += gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6
          frame.pending--
          gl.deleteQuery(query)
        }
        setTimeout(poll, 20)
      }
      if (drew) frame.view += cpu
    })
}

async function launch() {
  const server = await chromium.launchServer({ channel: 'chromium' }) // the headless shell has no GPU
  const browser = await chromium.connect(server.wsEndpoint())
  const close = async () => {
    await browser.close()
    await server.close()
  }
  return { browser, close, pid: server.process().pid }
}

async function open({ browser, pid }, path) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  })
  page.setDefaultTimeout(10_000)
  page.on('pageerror', (error) => console.error('page error:', error.message))
  await page.addInitScript(instrument, DRAWS)
  await page.goto(BASE + path)
  const client = await page.context().newCDPSession(page)
  return { page, client, pid }
}

const isReady = (page) => page.waitForFunction(() => window.__m.drawn)

// Timing

const at = (values, share) =>
  [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * share)] ?? NaN
const line = (values) =>
  [0.5, 0.95, 1].map((share) => at(values, share).toFixed(2).padStart(6)).join(' ')

/** Records the frames in which every expected 3D canvas was drawn while `act` runs. */
async function record(page, name, canvases, act) {
  await page.evaluate(() => {
    window.__m.frames.length = 0
    window.__m.on = true
  })
  await act()
  await page.waitForFunction(() => window.__m.frames.every((frame) => !frame.pending))
  const { frames, disjoint } = await page.evaluate(() => {
    window.__m.on = false
    return { frames: window.__m.frames, disjoint: window.__m.disjoint }
  })
  const moving = frames.filter((frame) => frame.drew >= canvases)
  const gaps = moving.slice(1).map((frame, i) => frame.now - moving[i].now)
  console.log(`\n${name}: ${moving.length} frames, ms (median, 95 %, max)`)
  console.log(`  CPU, whole page   ${line(moving.map((frame) => frame.cpu))}`)
  if (canvases) {
    console.log(`  CPU, 3D callbacks ${line(moving.map((frame) => frame.view))}`)
    console.log(`  GPU timers        ${line(moving.map((frame) => frame.gpu))}`)
    console.log(`  draw calls        ${Math.max(...moving.map((frame) => frame.calls))}`)
  }
  console.log(`  frame interval    ${line(gaps.filter((gap) => gap < 100))}`)
  if (disjoint) console.log(`  ${disjoint} disjoint GPU results: run it again`)
}

async function selectSeat(page, settle = 1200) {
  await page.mouse.click(602, 557) // D, row 7, seats 3 to 5
  await page.getByRole('region', { name: 'Seçili yer' }).waitFor()
  await page.waitForTimeout(settle)
}

async function openPanel(browser, mode) {
  const session = await open(browser, `/mekan?render=${mode}`)
  const { page } = session
  await page.getByRole('button', { name: '3 kişi', exact: true }).click()
  if (mode === '3d') await isReady(page)
  await page.waitForTimeout(500)
  await page.mouse.click(888, 576) // section D
  await page.waitForTimeout(1000)
  await selectSeat(page)
  return session
}

async function step(page) {
  for (const key of ['Right', 'Right', 'Up', 'Left', 'Down', 'Left']) {
    await page.keyboard.press(`Arrow${key}`)
    await page.waitForTimeout(520)
  }
}

/** Runs in the page. */
async function measureThroughput() {
  const { createBackdrop, createMapBackdrop } = await import('/src/renderer3d/index.ts')
  const { createVenueEngine } = await import('/src/engine/index.ts')
  const { default: geometry } = await import('/design/venue-geometry.json')
  const engine = createVenueEngine(geometry)
  const seat = { x: -8, y: 27.5, eye: 6.35 } // far away, with everyone in the picture
  const overview = { x: 0, y: 11.2, z: 3, scale: 16, pitch: 1 }
  const finish = ({ canvas }) => {
    const gl = canvas.getContext('webgl2')
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  }
  const time = (...parts) => {
    const run = (count) => {
      for (let i = 1; i <= count; i++) {
        for (const { draw } of parts) draw()
        if (i % 3 === 0) parts.forEach(({ target }) => finish(target))
      }
    }
    run(12)
    const start = performance.now()
    run(120)
    return (performance.now() - start) / 120
  }
  const viewPart = (post) => {
    const target = createBackdrop(engine, post)
    return { target, draw: () => target.draw(seat, 835, 567) }
  }
  const map = createMapBackdrop(engine)
  const panel = viewPart()
  const mapPart = { target: map, draw: () => map.draw(overview, 1440, 803) }
  return {
    panel: time(panel),
    'map and panel': time(panel, mapPart),
    'panel with bloom': time(viewPart({ bloom: true })),
    'panel with bloom and blur': time(viewPart({ bloom: true, blur: true })),
  }
}

/** One after the other: at the same time they would slow each other down. */
async function timings() {
  const browser = await launch()
  const flat = await openPanel(browser, '2d')
  await record(flat.page, 'Panel, 2D today', 0, () => step(flat.page))
  await flat.page.close()

  const deep = await openPanel(browser, '3d')
  await record(deep.page, 'Panel, 3D with the 2D map', 1, async () => {
    await step(deep.page)
    await step(deep.page)
  })
  await deep.page.close()

  const both = await open(browser, '/dev/3d')
  await isReady(both.page)
  await both.page.waitForTimeout(1500)
  await record(both.page, 'Map and panel, both 3D', 2, async () => {
    for (let i = 0; i < 6; i++) {
      await both.page.getByRole('button', { name: 'Uçuş' }).click()
      await both.page.waitForTimeout(1000)
    }
  })
  await both.page.close()

  const { page } = await open(browser, EMPTY)
  console.log('\nThroughput, ms per frame')
  for (const [name, ms] of Object.entries(await page.evaluate(measureThroughput))) {
    console.log(`  ${name.padEnd(26)} ${ms.toFixed(2)}`)
  }
  await browser.close()
}

// Memory

function gpuFootprint(browserPid) {
  const rows = execSync('ps -axo pid=,ppid=,command=').toString().split('\n')
  const row = rows.find(
    (text) => text.includes('--type=gpu-process') && +text.trim().split(/\s+/)[1] === browserPid,
  )
  const report = execSync(`footprint -p ${row.trim().split(/\s+/)[0]}`).toString()
  const [, size, unit] = /Footprint: ([\d.]+) (KB|MB|GB)/.exec(report)
  return size * { KB: 1 / 1024, MB: 1, GB: 1024 }[unit]
}

/** Waits until the GPU process has stopped giving memory back. */
async function memory({ page, client, pid }) {
  let gpu = gpuFootprint(pid)
  for (let i = 0; i < 14; i++) {
    await page.waitForTimeout(500)
    const next = gpuFootprint(pid)
    const settled = i > 3 && Math.abs(next - gpu) < 3
    gpu = next
    if (settled) break
  }
  await client.send('HeapProfiler.collectGarbage')
  const { usedSize, backingStorageSize = 0 } = await client.send('Runtime.getHeapUsage')
  return { heap: (usedSize + backingStorageSize) / 1024 / 1024, gpu }
}

function show(title, results) {
  console.log(`\n${title}`)
  const sum = ({ heap, gpu }) => heap + gpu
  const start = results[0][1]
  for (const [name, m] of results) {
    console.log(
      `  ${name.padEnd(28)} heap ${m.heap.toFixed(0)}  GPU ${m.gpu.toFixed(0)}` +
        `  added ${(sum(m) - sum(start)).toFixed(0)} MB`,
    )
  }
}

async function panelMemory() {
  const [flatBrowser, deepBrowser] = await Promise.all([launch(), launch()])
  const [before, [first, last]] = await Promise.all([
    openPanel(flatBrowser, '2d').then(memory),
    openPanel(deepBrowser, '3d').then(async (session) => {
      const opened = await memory(session)
      for (let i = 0; i < 10; i++) {
        await session.page.getByRole('button', { name: 'Seçimi kapat' }).click()
        await session.page.waitForTimeout(550)
        await selectSeat(session.page, 700)
      }
      return [opened, await memory(session)]
    }),
  ])
  await Promise.all([flatBrowser.close(), deepBrowser.close()])
  return [
    ['2D', before],
    ['3D', first],
    ['3D, opened 10 more times', last],
  ]
}

/** Runs in the page: builds, keeps and disposes scenes. */
async function runScenes(steps) {
  const { createBackdrop, createMapBackdrop } = await import('/src/renderer3d/index.ts')
  const { createVenueEngine } = await import('/src/engine/index.ts')
  const { default: geometry } = await import('/design/venue-geometry.json')
  window.__engine ??= createVenueEngine(geometry)
  window.__live ??= []
  const dispose = (backdrop) => {
    backdrop.canvas.remove()
    backdrop.dispose()
    window.__m.contexts.length = 0 // or the measurement itself would keep them alive
  }
  const build = async (isMap) => {
    const [width, height] = isMap ? [1440, 803] : [835, 567]
    const camera = isMap ? { x: 0, y: 11.2, z: 3, scale: 16, pitch: 1 } : { x: 6, y: 20, eye: 3.4 }
    const backdrop = (isMap ? createMapBackdrop : createBackdrop)(window.__engine)
    backdrop.canvas.style.cssText = `position:fixed;inset:0;width:${width}px;height:${height}px`
    document.body.append(backdrop.canvas)
    for (let i = 0; i < 30; i++) {
      await new Promise((done) => requestAnimationFrame(done))
      backdrop.draw(camera, width, height)
    }
    return backdrop
  }
  for (const name of steps) {
    if (name === 'dispose') window.__live.splice(0).forEach(dispose)
    else if (name === 'cycle') dispose(await build(false))
    else window.__live.push(await build(name === 'map'))
  }
}

async function sceneMemory() {
  const browser = await launch()
  const session = await open(browser, EMPTY)
  const results = [['nothing', await memory(session)]]
  for (const [name, steps] of [
    ['panel', ['panel']],
    ['panel and map', ['map']],
    ['both disposed', ['dispose']],
    ['10 times built and disposed', Array(10).fill('cycle')],
  ]) {
    await session.page.evaluate(runScenes, steps)
    results.push([name, await memory(session)])
  }
  await browser.close()
  return results
}

await timings()
const [panel, scene] = await Promise.all([panelMemory(), sceneMemory()])
show('Memory of /mekan with the panel open', panel)
show('Memory of the scene alone', scene)
