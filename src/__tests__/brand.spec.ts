// @vitest-environment node
// The brand layer (ADR-21): colours come from tokens, and the brand's words from brand.ts.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { PRODUCT, TAG, WORDMARK } from '../brand'

const sources = (dir: string) =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(vue|ts|css)$/.test(file) && !file.includes('__tests__'))
    .map((file) => join(dir, file))

const withoutComments = (file: string) =>
  readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<!:)\/\/.*$/gm, '')

/** Hex, colour functions of numbers, and "white" or "black" as a value. */
const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(\s*\d|:\s*(?:white|black)\b/i

describe('the brand layer', () => {
  it.each([...sources('src/components'), ...sources('src/views')])(
    '%s has no colour literal',
    (file) => {
      expect(withoutComments(file)).not.toMatch(COLOUR)
    },
  )

  it('keeps the brand words in brand.ts', () => {
    // Not inside an id such as the storage key 'sightline-flow', which no one reads.
    const words = new RegExp(`\\b(${[WORDMARK, TAG, PRODUCT].join('|')})\\b(?!-)`, 'i')
    const elsewhere = sources('src').filter(
      (file) => file !== join('src', 'brand.ts') && words.test(withoutComments(file)),
    )
    expect(elsewhere).toEqual([])
  })
})
