/**
 * Reads the themes out of src/themes.css, and writes their colours for the Android app
 * (mobile/lib/ui/themes.dart), so both always match:
 *   npm run themes
 */
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

const at = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url))
export const DART = at('mobile/lib/ui/themes.dart')

type Colors = Record<string, string>

/** Every theme's light and dark side, in the order of the file: `{ spark: { light: { accent: '#ff7a1a', … }, dark: … }, … }`. */
export function readThemes(): Record<string, { light: Colors; dark: Colors }> {
  const css = fs.readFileSync(at('src/themes.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({
    look: /\[data-look="(\w+)"\]/.exec(selector)?.[1] ?? 'spark',
    dark: selector.includes('data-theme="dark"'),
    vars: Object.fromEntries([...body.matchAll(/--([\w-]+):([^;]+);/g)].map((m) => [m[1], m[2].trim()])) as Colors,
  }))
  const own = (look: string, dark: boolean): Colors => Object.assign({}, ...blocks.filter((b) => b.look === look && b.dark === dark).map((b) => b.vars))
  const side = (look: string, dark: boolean): Colors => {
    // As the browser puts them together: a theme's dark side starts from its light side, then Spark's dark side.
    const all = { ...own('spark', false), ...own(look, false), ...(dark ? { ...own('spark', true), ...own(look, true) } : {}) }
    const real = (v: string): string => v.replace(/^var\(--([\w-]+)\)$/, (_, name: string) => real(all[name]))
    return Object.fromEntries(Object.entries(all).map(([k, v]) => [k, real(v)]))
  }
  return Object.fromEntries([...new Set(blocks.map((b) => b.look))].map((look) => [look, { light: side(look, false), dark: side(look, true) }]))
}

/** In the order that `Pal` in mobile/lib/ui/theme.dart reads them. */
const ROWS = [
  ['frame', 'card', 'card-2', 'card-3', 'line', 'line-2'],
  ['fg', 'fg-2', 'muted', 'faint'],
  ['side', 'side-2', 'side-3', 'side-fg-2', 'side-muted'],
  ['accent', 'on-accent', 'accent-soft', 'accent-ink', 'side-accent', 'side-on-accent', 'fg-accent', 'glow', 'side-glow'],
  ['late-soft', 'late-ink', 'soon-soft', 'soon-ink', 'ok-soft', 'ok-ink'],
  ['t-blue', 't-blue-i', 't-pink', 't-pink-i', 't-green', 't-green-i', 't-orange', 't-orange-i'],
  ['t-violet', 't-violet-i', 't-teal', 't-teal-i', 't-yellow', 't-yellow-i', 't-grey', 't-grey-i'],
]

export function toDart(themes = readThemes()) {
  const color = (v: string) => {
    if (!/^#[0-9a-f]{6}$/i.test(v)) throw new Error(`Not a plain colour: ${v}`)
    return `Color(0xff${v.slice(1).toLowerCase()})`
  }
  const list = (side: 'light' | 'dark') =>
    Object.entries(themes)
      .map(([look, t]) => {
        const v = t[side]
        const flags = `${side === 'dark' ? 'dark: true, ' : ''}${v.grain === 'none' ? 'flat: true, ' : ''}`
        return [`  '${look}': Pal('${look}', ${flags}[`, ...ROWS.flatMap((r) => [`    // ${r.join(', ')}`, `    ${r.map((k) => color(v[k])).join(', ')},`]), '  ]),'].join('\n')
      })
      .join('\n')
  return `// Written by \`npm run themes\` from src/themes.css. Change the colours there, not here.
// dart format off
import 'package:flutter/painting.dart';

import 'theme.dart';

/// Every theme's light side, in the order the picker shows them.
const lightThemes = <String, Pal>{
${list('light')}
};

/// And its dark side.
const darkThemes = <String, Pal>{
${list('dark')}
};
`
}

if (process.argv.includes('--write')) {
  fs.writeFileSync(DART, toDart())
  console.log(`${Object.keys(readThemes()).length} themes written to mobile/lib/ui/themes.dart`)
}
