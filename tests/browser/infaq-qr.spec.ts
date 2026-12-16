import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'

const QRIS_PAYLOAD =
  '00020101021126580013ID.CO.BRI.WWW01189360000200119810260208119810260303UMI51440014ID.CO.QRIS.WWW0215ID10221509367660303UMI5204866153033605802ID5922DKM Al-Hakam BPH Migas6015JAKARTA SELATAN61051271062070703A01630457F2'

async function decodePng(path: string) {
  const image = PNG.sync.read(await readFile(path))
  return jsQR(new Uint8ClampedArray(image.data), image.width, image.height)?.data
}

test('displayed and downloaded QRIS are scannable', async ({ page }, testInfo) => {
  await page.goto('/#infaq')
  await page.locator('#qrsvg').evaluate((element) => element.scrollIntoView({ block: 'center' }))

  const screenshotPath = testInfo.outputPath('qris-screen.png')
  await page.locator('#qrsvg').screenshot({ path: screenshotPath })
  expect(await decodePng(screenshotPath)).toBe(QRIS_PAYLOAD)

  const downloadPath = testInfo.outputPath('qris-download.png')
  const downloadPromise = page.waitForEvent('download')
  await page.locator('#qrs-btn').click()
  const download = await downloadPromise
  await download.saveAs(downloadPath)

  expect(await decodePng(downloadPath)).toBe(QRIS_PAYLOAD)
})
