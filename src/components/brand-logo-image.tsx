'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

interface Props {
  src: string
  px: number
  className: string
  // Shown instead if the logo fails to load (e.g. deleted from storage).
  fallback: ReactNode
}

// The <img> half of BrandMark. A client component only so a broken logo can
// fall back to the initials; BrandMark itself stays server-compatible.
export function BrandLogoImage({ src, px, className, fallback }: Props) {
  const [failed, setFailed] = useState(false)
  const img = useRef<HTMLImageElement>(null)

  // An error before hydration never reaches onError; catch it here.
  useEffect(() => {
    const el = img.current
    if (el && el.complete && el.naturalWidth === 0) setFailed(true)
  }, [])

  if (failed) return fallback
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center overflow-hidden bg-white ring-1 ring-black/10 ring-inset ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- stored logos are tiny and already sized; a plain img keeps them out of Next's image optimizer entirely */}
      <img
        ref={img}
        src={src}
        alt=""
        width={px}
        height={px}
        // Not lazy: a deferred lazy image can report complete with no pixels,
        // which the effect above would mistake for a broken logo.
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="size-full object-contain"
      />
    </span>
  )
}
