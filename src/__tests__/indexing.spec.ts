// @vitest-environment jsdom
// @vitest-environment node
// Unofficial brand concept: search engines must stay out (ADR-12).
import { expect, it } from 'vitest'

import html from '../../index.html?raw'
import robots from '../../public/robots.txt?raw'

it('robots.txt closes the whole site to every crawler', () => {
  expect(robots.trim().split(/\r?\n/)).toEqual(['User-agent: *', 'Disallow: /'])
})

it('the page asks not to be indexed, and keeps its description', () => {
  const doc = new DOMParser().parseFromString(html, 'text/html')

  const robots = doc.querySelector('meta[name="robots"]')?.getAttribute('content')
  expect(robots).toBe('noindex, nofollow')

  const description = doc.querySelector('meta[name="description"]')?.getAttribute('content')
  expect(description).toBeTruthy()
})
