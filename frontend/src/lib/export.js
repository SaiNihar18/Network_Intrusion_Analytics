function download(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

/**
 * Download rows as CSV.
 * columns: [{ key, label, csv?: (row) => value }]
 */
export function exportCsv(rows, columns, name) {
  const escape = (v) => {
    if (v == null) return ''
    const s = Array.isArray(v) ? v.join(' & ') : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [
    columns.map((c) => escape(c.label ?? c.key)).join(','),
    ...rows.map((r) => columns.map((c) => escape(c.csv ? c.csv(r) : r[c.key])).join(',')),
  ]
  download(new Blob([`${lines.join('\n')}\n`], { type: 'text/csv;charset=utf-8' }), `${slug(name)}.csv`)
}

/**
 * Download the first chart SVG inside `container` as a standalone .svg file.
 * CSS variables are resolved to the current theme's colours so the file renders anywhere.
 */
export function exportSvg(container, name) {
  const svg = container?.querySelector('svg.recharts-surface')
  if (!svg) return false
  const clone = svg.cloneNode(true)
  const root = getComputedStyle(document.documentElement)
  const resolve = (value) => value.replace(/var\((--[\w-]+)\)/g, (_, v) => root.getPropertyValue(v).trim() || 'currentColor')

  clone.querySelectorAll('*').forEach((el) => {
    for (const attr of ['fill', 'stroke', 'stop-color', 'color']) {
      const v = el.getAttribute(attr)
      if (v && v.includes('var(')) el.setAttribute(attr, resolve(v))
    }
    const style = el.getAttribute('style')
    if (style && style.includes('var(')) el.setAttribute('style', resolve(style))
  })
  const { width, height } = svg.getBoundingClientRect()
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  clone.setAttribute('width', width)
  clone.setAttribute('height', height)
  clone.setAttribute('style', `background:${root.getPropertyValue('--surface').trim()};font-family:${root.getPropertyValue('--font-sans')}`)
  download(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }), `${slug(name)}.svg`)
  return true
}
