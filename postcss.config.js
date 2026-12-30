import autoprefixer from 'autoprefixer'

/** Hover styles apply only where there is a pointer: on touch they would stick after a tap. */
const hoverOnly = {
  postcssPlugin: 'hover-only',
  Once(root, { AtRule }) {
    root.walkRules(/:hover/, (rule) => {
      if (/hover/.test(rule.parent.params ?? '')) return
      const media = new AtRule({ name: 'media', params: '(hover:hover)' })
      media.append(rule.clone({ selectors: rule.selectors.filter((s) => s.includes(':hover')) }))
      rule.after(media)
      const rest = rule.selectors.filter((s) => !s.includes(':hover'))
      if (rest.length) rule.selectors = rest
      else rule.remove()
    })
  },
}

export default { plugins: [hoverOnly, autoprefixer] }
