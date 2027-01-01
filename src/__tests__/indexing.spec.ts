// @vitest-environment jsdom
// The site is open to search engines, and says what it is (ADR-23).
import { expect, it } from 'vitest'

import html from '../../index.html?raw'
import robots from '../../public/robots.txt?raw'
import sitemap from '../../public/sitemap.xml?raw'
import { RIBBON, SITE_TITLE } from '../brand'

const HOME = 'https://sightline-five-tawny.vercel.app/'
const doc = new DOMParser().parseFromString(html, 'text/html')
const content = (selector: string) => doc.querySelector(selector)?.getAttribute('content')

it('robots.txt allows every crawler and links the sitemap', () => {
  expect(robots.trim().split(/\r?\n/)).toEqual([
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${HOME}sitemap.xml`,
  ])
})

it('the sitemap lists the home page only', () => {
  const xml = new DOMParser().parseFromString(sitemap, 'application/xml')
  expect([...xml.querySelectorAll('loc')].map((loc) => loc.textContent)).toEqual([HOME])
})

it('the page can be indexed, as the home page', () => {
  expect(doc.querySelector('meta[name="robots"]')).toBeNull()
  expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(HOME)
})

it('the title and the share card say it is a concept', () => {
  expect(doc.title).toBe(SITE_TITLE)
  expect(content('meta[property="og:title"]')).toBe(SITE_TITLE)
  const description = content('meta[name="description"]')
  expect(description).toMatch(/independent concept, not affiliated with Biletix/)
  expect(description).toMatch(/fictional event, with no ticket sales/)
  expect(content('meta[property="og:description"]')).toBe(description)
})

it('the structured data describes a website, not a concert or a sale', () => {
  const data = [...doc.querySelectorAll('script[type="application/ld+json"]')].map(
    (script) => JSON.parse(script.textContent!) as Record<string, unknown>,
  )
  expect(data.map((entry) => entry['@type'])).toEqual(['WebSite'])
  expect(JSON.stringify(data)).not.toMatch(/Event|Offer|Product/)
})

it('describes the project to readers without JavaScript', () => {
  // A parser with scripting on, as jsdom's, keeps the content of noscript as text.
  const text = doc.querySelector('noscript')?.textContent?.replace(/\s+/g, ' ')
  expect(text).toContain(RIBBON)
  expect(text).toContain('not affiliated with Biletix')
  expect(text).toContain('no ticket sales')
})
