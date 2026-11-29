import { useCallback, useEffect, useRef, useState } from 'react'
import { Maximize2, X } from 'lucide-react'

function Dialog({ src, alt, onClose }) {
  const closeRef = useRef(null)

  useEffect(() => {
    const previous = document.activeElement
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      previous?.focus?.()
    }
  }, [onClose])

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={alt} onClick={onClose}>
      <button ref={closeRef} type="button" className="btn btn-icon lightbox-close" onClick={onClose} aria-label="Close">
        <X size={16} />
      </button>
      <img src={src} alt={alt} onClick={(e) => e.stopPropagation()} />
    </div>
  )
}

/** Thumbnail that opens full-size; shows a note if the image hasn't been generated. */
export default function ZoomImage({ src, alt }) {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  if (failed) return <p className="note">Image not generated yet. Run the pipeline to create it.</p>
  return (
    <>
      <button type="button" className="zoom-thumb" onClick={() => setOpen(true)} aria-label={`Enlarge: ${alt}`}>
        <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />
        <span className="zoom-hint">
          <Maximize2 size={12} aria-hidden="true" /> Enlarge
        </span>
      </button>
      {open && <Dialog src={src} alt={alt} onClose={close} />}
    </>
  )
}
