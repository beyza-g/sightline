// Performance budget (ADR-9): the JavaScript a first visit to "/" downloads, gzipped.
// It reads Vite's manifest: the entry, the landing route and everything they import statically.
// Run after a build. BUDGET_BYTES overrides the limit.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { gzipSync } from 'node:zlib'

const DIST = 'dist'
const ENTRIES = ['index.html', 'src/views/EventView.vue']
const budget = Number(process.env.BUDGET_BYTES ?? 250_000)

const manifest = JSON.parse(readFileSync(join(DIST, '.vite/manifest.json'), 'utf8'))
const files = new Set()
const seen = new Set()

function add(key) {
  const chunk = manifest[key]
  if (!chunk) throw new Error(`"${key}" is not in the build manifest; update ENTRIES.`)
  if (seen.has(key)) return
  seen.add(key)
  if (chunk.file.endsWith('.js')) files.add(chunk.file)
  chunk.imports?.forEach(add)
}
ENTRIES.forEach(add)

const kb = (bytes) => `${(bytes / 1000).toFixed(1)} KB`
let total = 0
for (const file of files) {
  const size = gzipSync(readFileSync(join(DIST, file))).length
  total += size
  console.log(`${kb(size).padStart(10)}  ${file}`)
}
console.log(`${kb(total).padStart(10)}  initial JS, gzip (limit ${kb(budget)})`)

if (total > budget) {
  console.error('Over the performance budget.')
  process.exit(1)
}
