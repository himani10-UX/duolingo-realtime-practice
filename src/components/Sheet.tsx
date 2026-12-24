import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Icon'

// The panel that slides up from the bottom.
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close.current()
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      before?.focus({ preventScroll: true })
    }
  }, [])

  return (
    <div className="sheet" role="dialog" aria-label={label} tabIndex={-1} ref={panel}>
      <button type="button" className="round-button sheet-close" aria-label="Close" onClick={onClose}><Icon name="Close" size={18} /></button>
      {children}
    </div>
  )
}
