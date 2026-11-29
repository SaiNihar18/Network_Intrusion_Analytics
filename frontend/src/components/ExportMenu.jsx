import { useEffect, useId, useRef, useState } from 'react'
import { Download, FileImage, FileSpreadsheet } from 'lucide-react'
import { exportCsv, exportSvg } from '../lib/export'

/**
 * Export dropdown for a panel.
 * csv: { rows, columns, name }   svg: { ref, name }  (either may be omitted)
 */
export default function ExportMenu({ csv, svg }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    wrapRef.current?.querySelector('[role="menuitem"]')?.focus()
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const disabled = !csv?.rows?.length && !svg

  const run = (fn) => {
    fn()
    setOpen(false)
  }

  return (
    <div className="popover-wrap" ref={wrapRef}>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
      >
        <Download size={14} aria-hidden="true" /> Export
      </button>
      {open && (
        <div className="popover" role="menu" id={menuId}>
          {csv?.rows?.length > 0 && (
            <button type="button" role="menuitem" className="menu-item" onClick={() => run(() => exportCsv(csv.rows, csv.columns, csv.name))}>
              <FileSpreadsheet size={14} aria-hidden="true" /> Download CSV
            </button>
          )}
          {svg && (
            <button type="button" role="menuitem" className="menu-item" onClick={() => run(() => exportSvg(svg.ref.current, svg.name))}>
              <FileImage size={14} aria-hidden="true" /> Download chart (SVG)
            </button>
          )}
        </div>
      )}
    </div>
  )
}
