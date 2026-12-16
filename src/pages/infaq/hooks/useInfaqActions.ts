// Port of the InfaqSection.astro script: copy the account number and save the QR as PNG.
// Toasts are the section's own plain variant (doc §6 quirk 3).
import { useCallback, type RefObject } from 'react'
import { useToastStore } from '@/store/useToastStore'

const ACCOUNT_NUMBER = '037801002324306'

export function useInfaqActions(qrRef: RefObject<SVGSVGElement | null>) {
  const toast = useToastStore((state) => state.showPlain)

  const copyAccount = useCallback(() => {
    const message = 'Nomor rekening disalin'
    const fallback = () => {
      const area = document.createElement('textarea')
      area.value = ACCOUNT_NUMBER
      area.style.cssText = 'position:fixed;opacity:0'
      document.body.appendChild(area)
      area.select()
      try {
        document.execCommand('copy')
        toast(message)
      } catch {
        toast('Salin manual: ' + ACCOUNT_NUMBER)
      }
      area.remove()
    }
    try {
      navigator.clipboard.writeText(ACCOUNT_NUMBER).then(() => toast(message), fallback)
    } catch {
      fallback()
    }
  }, [toast])

  const saveQr = useCallback(() => {
    const el = qrRef.current
    if (!el) return
    const vb = el.viewBox.baseVal.width
    const k = 16
    const n = (vb + 8) * k
    const sv = new XMLSerializer()
      .serializeToString(el)
      .replace('<svg', `<svg width="${vb * k}" height="${vb * k}"`)
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = n
      const context = canvas.getContext('2d')!
      context.fillStyle = '#fff'
      context.fillRect(0, 0, n, n)
      context.imageSmoothingEnabled = false
      context.drawImage(image, 4 * k, 4 * k, vb * k, vb * k)
      canvas.toBlob((blob) => {
        if (!blob) {
          toast('Gagal menyiapkan gambar')
          return
        }
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = 'QRIS-Infaq-DKM-Al-Hakam.png'
        document.body.appendChild(anchor)
        anchor.click()
        setTimeout(() => {
          URL.revokeObjectURL(url)
          anchor.remove()
        }, 1000)
        toast('Gambar QR disimpan')
      }, 'image/png')
    }
    image.onerror = () => toast('Gagal menyiapkan gambar')
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sv)
  }, [qrRef, toast])

  return { copyAccount, saveQr }
}
