// Small browser helpers (clipboard, downloads). Kept out of components so they can be
// unit-tested and reused.

/** Copies text with the async Clipboard API, falling back to execCommand. */
export async function copyText(value: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value)
    return
  } catch {
    // Fall back below: insecure origins and older WebViews reject the async API.
  }
  const area = document.createElement('textarea')
  area.value = value
  area.style.cssText = 'position:fixed;opacity:0'
  document.body.appendChild(area)
  area.select()
  try {
    if (!document.execCommand('copy')) throw new Error('copy failed')
  } finally {
    area.remove()
  }
}

/** Triggers a download for a blob and releases the object URL afterwards. */
export function downloadBlob(blob: Blob, fileName: string, revokeAfterMs = 60_000): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.hidden = true
  document.body.append(anchor)
  try {
    anchor.click()
  } finally {
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), revokeAfterMs)
  }
}

export function errorMessage(
  error: unknown,
  fallback = 'Terjadi kesalahan. Silakan coba kembali.',
): string {
  return error instanceof Error ? error.message : fallback
}
