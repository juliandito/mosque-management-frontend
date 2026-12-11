import { forwardRef } from 'react'
import { QRIS_PATH } from './qris-path'

export const QrisSvg = forwardRef<SVGSVGElement>(function QrisSvg(_props, ref) {
  return (
    <svg
      ref={ref}
      id="qrsvg"
      viewBox="0 0 69 69"
      shapeRendering="crispEdges"
      role="img"
      aria-label="Kode QRIS infaq DKM Al-Hakam BPH Migas"
    >
      <path fill="#fff" d="M0 0h69v69H0z" />
      <path stroke="#000" d={QRIS_PATH} />
    </svg>
  )
})
