import { forwardRef } from 'react'
import { QRIS_PATH } from './qris-path'

export const QrisSvg = forwardRef<SVGSVGElement>(function QrisSvg(_props, ref) {
  return (
    <svg
      ref={ref}
      id="qrsvg"
      viewBox="0 0 61 61"
      shapeRendering="crispEdges"
      role="img"
      aria-label="Kode QRIS infaq DKM Al-Hakam BPH Migas"
    >
      <path className="qrline" stroke="#000" d={QRIS_PATH} />
    </svg>
  )
})
