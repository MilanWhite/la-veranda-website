'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { FaTimes } from 'react-icons/fa'

import { CATERING_PATH } from '@/lib/christmasCatering'
import { CateringTitle, OrderBy, xmasClass } from './CateringTitle'

const SEEN = 'christmas-catering-2026'

// Christmas catering popup on the homepage, shown once per visitor (remembered in the
// browser), a moment after the page opens.
export function CateringPopup() {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    try {
      if (localStorage.getItem(SEEN)) return
    } catch {
      return // storage blocked: it would come back on every visit, so don't show it
    }
    const timer = setTimeout(() => {
      if (dialog.current?.open === false) dialog.current.showModal()
      localStorage.setItem(SEEN, '1')
    }, 1200)
    return () => clearTimeout(timer)
  }, [])

  const close = () => dialog.current?.close()

  return (
    <dialog
      ref={dialog}
      className={`${xmasClass} xmas-popup`}
      aria-label="Christmas Catering"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="xmas-popup-body xmas-garland">
        <button type="button" className="xmas-popup-close" aria-label="Close" onClick={close}>
          <FaTimes />
        </button>
        <CateringTitle as="h2" />
        <OrderBy />
        <Link href={CATERING_PATH} className="xmas-button" onClick={close}>
          View Menu &amp; Order
        </Link>
      </div>
    </dialog>
  )
}
