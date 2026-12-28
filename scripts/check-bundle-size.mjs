// Performance budget (ADR-9): the JavaScript a first visit to "/" downloads, gzipped.
// It reads Vite's manifest: the entry, the landing route and everything they import statically.
// The 3D chunk has its own limit (ADR-16), and nothing on a first visit may import it.
// Run after a build. BUDGET_BYTES overrides the first limit.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { gzipSync } from 'node:zlib'

const DIST = 'dist'
const ENTRIES = ['index.html', 'src/views/EventView.vue']
const VENUE = 'src/views/VenueView.vue'
const RENDERER_3D = 'src/renderer3d/index.ts'
const BUDGET_3D = 180_000
const budget = Number(process.env.BUDGET_BYTES ?? 250_000)

const manifest = JSON.parse(readFileSync(join(DIST, '.vite/manifest.json'), 'utf8'))

/** The files that these entries load, with everything they import statically. */
function filesOf(entries) {
  const files = new Set()
  const seen = new Set()
  const add = (key) => {
    const chunk = manifest[key]
    if (!chunk) throw new Error(`"${key}" is not in the build manifest; update the entries.`)
    if (seen.has(key)) return
    seen.add(key)
    if (chunk.file.endsWith('.js')) files.add(chunk.file)
    chunk.imports?.forEach(add)
  }
  entries.forEach(add)
  return files
}

const kb = (bytes) => `${(bytes / 1000).toFixed(1)} KB`
const read = (file) => readFileSync(join(DIST, file))

function measure(files, name, limit) {
  let total = 0
  for (const file of files) {
    const size = gzipSync(read(file)).length
    total += size
    console.log(`${kb(size).padStart(10)}  ${file}`)
  }
  console.log(`${kb(total).padStart(10)}  ${name}, gzip (limit ${kb(limit)})`)
  if (total <= limit) return
  console.error('Over the performance budget.')
  process.exitCode = 1
}

const initial = filesOf(ENTRIES)
const venue = filesOf([...ENTRIES, VENUE])
measure(initial, 'initial JS', budget)
measure(
  [...filesOf([RENDERER_3D])].filter((file) => !venue.has(file)),
  '3D chunk',
  BUDGET_3D,
)

for (const file of venue) {
  if (!read(file).includes('WebGLRenderer')) continue
  console.error(`three is in ${file}, which loads without the 3D view.`)
  process.exitCode = 1
}
