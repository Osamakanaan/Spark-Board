import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DART, readThemes, toDart } from '../scripts/themes'
import { DICTS } from './i18n'

const themes = readThemes()

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [x, y] = [light(a), light(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

/** [text, what it stands on, the least contrast] */
const READABLE: [string, string, number][] = [
  ['fg', 'card', 12],
  ['fg', 'frame', 12],
  ['fg-2', 'card-2', 7],
  ['muted', 'card', 4.5],
  ['muted', 'frame', 4.5],
  ['muted', 'card-2', 4.4],
  ['side-fg', 'side', 12],
  ['side-fg-2', 'side-2', 8],
  ['side-muted', 'side', 5],
  ['side-muted', 'side-2', 4.5],
  ['side-accent', 'side-2', 4],
  ['on-accent', 'accent', 3.4],
  ['side-on-accent', 'side-accent', 3],
  ['accent-ink', 'accent-soft', 4.5],
  ['accent', 'card', 3],
  ['fg-accent', 'fg', 3],
]
/** The first look of the board, kept as it was. */
const AS_IT_WAS = /^(spark|classic) .*accent|^classic .*muted/

describe('themes', () => {
  it('have a name in both languages, in the same order', () => {
    for (const t of Object.values(DICTS)) expect(Object.keys(t.looks)).toEqual(Object.keys(themes))
  })

  it('can be read, light and dark', () => {
    const weak = Object.entries(themes).flatMap(([look, sides]) =>
      Object.entries(sides).flatMap(([side, v]) =>
        READABLE.map(([text, on, least]) => ({ what: `${look} ${side}: ${text} on ${on}`, got: contrast(v[text], v[on]), least })).filter((x) => x.got < x.least && !AS_IT_WAS.test(x.what)),
      ),
    )
    expect(weak.map((x) => `${x.what} is ${x.got.toFixed(2)}, needs ${x.least}`)).toEqual([])
  })

  it('leave late, soon and done alone', () => {
    for (const { light: a, dark: b } of Object.values(themes)) {
      for (const k of ['late', 'soon', 'ok']) expect([a[k], b[k]]).toEqual([themes.spark.light[k], themes.spark.dark[k]])
    }
  })

  it('are the same in the Android app (npm run themes)', () => {
    expect(fs.readFileSync(DART, 'utf8')).toBe(toDart())
  })
})
