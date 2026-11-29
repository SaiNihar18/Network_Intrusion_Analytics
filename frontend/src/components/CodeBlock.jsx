import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

const SQL_KEYWORDS = /\b(SELECT|FROM|JOIN|ON|WHERE|AND|OR|GROUP|BY|ORDER|AS|CASE|WHEN|THEN|ELSE|END|SUM|COUNT|AVG|MIN|MAX|ROUND|LEFT|BETWEEN|IS|NULL|LIMIT|DESC|ASC|NOT)\b/g

function highlightSql(line) {
  // Split into comment / string / param / other segments, then colour keywords.
  const parts = []
  const re = /(--.*$)|('(?:[^']|'')*')|(\$\d+(?:::\w+)?)/g
  let last = 0
  let m
  while ((m = re.exec(line))) {
    if (m.index > last) parts.push({ t: 'code', v: line.slice(last, m.index) })
    parts.push({ t: m[1] ? 'cmt' : m[2] ? 'str' : 'param', v: m[0] })
    last = m.index + m[0].length
  }
  if (last < line.length) parts.push({ t: 'code', v: line.slice(last) })

  return parts.map((p, i) => {
    if (p.t !== 'code') return <span key={i} className={p.t}>{p.v}</span>
    const pieces = p.v.split(SQL_KEYWORDS)
    return pieces.map((s, j) => (j % 2 ? <span key={`${i}-${j}`} className="kw">{s}</span> : s))
  })
}

export default function CodeBlock({ code, language = 'text', numbered = false, label = 'Code' }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard blocked */
    }
  }
  return (
    <div className={`code-block ${numbered ? 'numbered' : ''}`}>
      <pre aria-label={label}>
        <code>
          {code.split('\n').map((line, i) => (
            <span key={i} className="line">
              {language === 'sql' ? highlightSql(line) : line}
              {'\n'}
            </span>
          ))}
        </code>
      </pre>
      <button type="button" className="btn btn-ghost btn-sm btn-icon code-copy" onClick={copy} aria-label={copied ? 'Copied' : 'Copy to clipboard'}>
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
    </div>
  )
}
