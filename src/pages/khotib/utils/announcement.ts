// Maklumat Jumat: text and PDF. Port of Astro scripts/khotib.ts (`readAnnouncement`, the
// `mkp` handler). The wording is verbatim and covered by announcement.test.ts.
import { rupiah } from '@/utils/accounting'
import { displayDate, utcDate } from '@/utils/dates'

export type TAmountKey =
  'opening' | 'infaq' | 'donors' | 'other' | 'operational' | 'study' | 'facilities'

export const AMOUNT_KEYS: TAmountKey[] = [
  'opening',
  'infaq',
  'donors',
  'other',
  'operational',
  'study',
  'facilities',
]

export const AMOUNT_LABELS: Record<TAmountKey, string> = {
  opening: 'Saldo awal',
  infaq: 'Infaq Jumat',
  donors: 'Donasi donatur',
  other: 'Pemasukan lainnya',
  operational: 'Pengeluaran operasional',
  study: 'Pengeluaran kajian',
  facilities: 'Pengeluaran sarana',
}

/** Raw form values, as typed (all strings, except the `off` checkbox). */
export interface IAnnouncementForm {
  date: string
  from: string
  to: string
  khatib: string
  prayer: string
  off: boolean
  amounts: Record<TAmountKey, string>
  donorList: string
  goalName: string
  goal: string
  raised: string
}

export interface IAnnouncement {
  date: string
  from: string
  to: string
  khatib: string
  prayer: string
  off: boolean
  amounts: Record<TAmountKey, bigint>
  income: bigint
  expense: bigint
  closing: bigint
  donorList: string[]
  goalName: string
  goal: bigint
  raised: bigint
  points: string[]
  text: string
}

export function friday(value: string): string {
  if (utcDate(value).getUTCDay() !== 5) throw new Error('Tanggal pelaksanaan harus hari Jumat.')
  return value
}

export function period(form: Pick<IAnnouncementForm, 'date' | 'from' | 'to'>): {
  from: string
  to: string
} {
  friday(form.date)
  const { from, to } = form
  utcDate(from)
  utcDate(to)
  if (from > to) throw new Error('Awal periode tidak boleh melewati akhir periode.')
  return { from, to }
}

function money(raw: string, signed = false): bigint {
  const value = raw.trim()
  if (!/^-?\d+$/.test(value) || (!signed && value.startsWith('-'))) {
    throw new Error(
      'Isi semua angka dengan Rupiah bulat yang valid; selain saldo awal, angka tidak boleh negatif.',
    )
  }
  return BigInt(value)
}

export function buildAnnouncement(form: IAnnouncementForm): IAnnouncement {
  const date = friday(form.date)
  const { from, to } = period(form)
  const khatib = form.khatib.trim()
  const off = form.off
  const prayer = form.prayer
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(prayer)) throw new Error('Waktu Dzuhur harus valid.')
  if (!off && !khatib) throw new Error('Isi nama khotib, atau tandai Jumat libur.')
  const donorText = form.donorList.trim()
  const goalName = form.goalName.trim()
  if (khatib.length > 200 || donorText.length > 20000 || goalName.length > 500) {
    throw new Error('Teks melebihi panjang yang diizinkan.')
  }
  const amounts = Object.fromEntries(
    AMOUNT_KEYS.map((key) => [key, money(form.amounts[key], key === 'opening')]),
  ) as Record<TAmountKey, bigint>
  const income = amounts.infaq + amounts.donors + amounts.other
  const expense = amounts.operational + amounts.study + amounts.facilities
  const closing = amounts.opening + income - expense
  const donorList = donorText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const goal = money(form.goal)
  const raised = money(form.raised)
  const points = [
    '1. Pembukaan\nAssalamu’alaikum warahmatullahi wabarakatuh. Alhamdulillahi rabbil ‘alamin. Segala puji bagi Allah SWT. Shalawat dan salam semoga tercurah kepada Nabi Muhammad SAW, keluarga, sahabat, dan umatnya. Jamaah yang dirahmati Allah, berikut maklumat DKM Al-Hakam BPH Migas.',
    off
      ? `2. Informasi pelaksanaan Jumat\nPada ${displayDate(date)}, pelaksanaan Jumat di masjid ini diliburkan. Tidak ada khutbah maupun shalat Jumat di lokasi ini. Waktu Dzuhur adalah pukul ${prayer} WIB. Mohon jamaah menyesuaikan pelaksanaan ibadah sesuai ketentuan.`
      : `2. Khotib dan waktu shalat\nPada ${displayDate(date)}, khotib yang dijadwalkan adalah ${khatib}. Waktu Dzuhur pukul ${prayer} WIB. Mohon jamaah menjaga ketertiban, merapatkan saf saat shalat, dan menyimak khutbah dengan tenang.`,
    `3. Laporan keuangan\nPeriode ${displayDate(from)} sampai ${displayDate(to)}.\n${AMOUNT_KEYS.map((key) => `${AMOUNT_LABELS[key]}: ${rupiah(amounts[key])}`).join('\n')}\nTotal pemasukan: ${rupiah(income)}.\nTotal pengeluaran: ${rupiah(expense)}.\nSaldo akhir = saldo awal + pemasukan - pengeluaran = ${rupiah(amounts.opening)} + ${rupiah(income)} - ${rupiah(expense)} = ${rupiah(closing)}.`,
    `4. Apresiasi donatur\n${donorList.length ? `Terima kasih kepada para donatur:\n${donorList.join('\n')}\n` : ''}Jazakumullahu khairan kepada seluruh jamaah dan donatur atas infaq serta dukungannya. Semoga Allah menerima amal dan melimpahkan keberkahan.`,
    goal > 0n
      ? `5. Penggalangan dana\n${goalName || 'Program penggalangan dana masjid'}: target ${rupiah(goal)}, terkumpul ${rupiah(raised)} (${Number((raised * 1000n) / goal > 1000n ? 1000n : (raised * 1000n) / goal) / 10}% dari target), kekurangan ${rupiah(goal > raised ? goal - raised : 0n)}. Jamaah yang berkenan dapat menghubungi pengurus DKM.`
      : `5. Dukungan kegiatan masjid\n${goalName ? `${goalName}. ` : ''}${raised > 0n ? `Dana terkumpul ${rupiah(raised)}. ` : ''}Target penggalangan dana belum ditetapkan. Jamaah yang ingin mendukung kegiatan dan pemeliharaan masjid dapat menghubungi pengurus DKM.`,
    '6. Penutup dan doa\nDemikian maklumat DKM Al-Hakam BPH Migas. Mari menjaga kebersihan, ketertiban, dan kenyamanan masjid. Semoga Allah SWT menerima ibadah kita, mengampuni dosa kita, serta memberikan kesehatan dan keberkahan kepada jamaah dan keluarga. Aamiin ya rabbal ‘alamin. Wassalamu’alaikum warahmatullahi wabarakatuh.',
  ]
  const text = `DKM AL-HAKAM BPH MIGAS\nMAKLUMAT JUMAT — ${displayDate(date)}\nPeriode laporan: ${displayDate(from)} – ${displayDate(to)}\n\n${points.join('\n\n')}`
  return {
    date,
    from,
    to,
    khatib,
    prayer,
    off,
    amounts,
    income,
    expense,
    closing,
    donorList,
    goalName,
    goal,
    raised,
    points,
    text,
  }
}

/** Builds and downloads the PDF (jsPDF is loaded on demand). */
export async function downloadAnnouncementPdf(
  data: IAnnouncement,
  assertAllowed: () => void,
): Promise<void> {
  const { jsPDF } = await import('jspdf')
  assertAllowed()
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const margin = 16
  const width = doc.internal.pageSize.getWidth() - margin * 2
  const bottom = doc.internal.pageSize.getHeight() - margin
  let y = margin
  const room = (height: number) => {
    if (y + height > bottom) {
      doc.addPage()
      y = margin
    }
  }
  // Built-in PDF fonts do not support typographic punctuation reliably.
  const plain = (value: string) =>
    value.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-')
  const paragraph = (value: string, size = 10, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    const lines = doc.splitTextToSize(plain(value), width) as string[]
    for (const line of lines) {
      room(6)
      doc.text(line, margin, y + 4)
      y += 5.5
    }
    y += 3
  }
  paragraph('DKM AL-HAKAM BPH MIGAS', 16, true)
  paragraph(`MAKLUMAT JUMAT - ${displayDate(data.date)}`, 12, true)
  paragraph(`Periode laporan: ${displayDate(data.from)} sampai ${displayDate(data.to)}`)
  if (data.off) paragraph('LIBUR - Tidak ada khutbah maupun shalat Jumat di lokasi ini.', 11, true)
  paragraph('Ringkasan keuangan', 12, true)
  const row = (label: string, value: string, bold = false) => {
    room(9)
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(10)
    doc.setDrawColor(180)
    doc.rect(margin, y, width, 8)
    doc.text(label, margin + 2, y + 5.5)
    doc.text(plain(value), margin + width - 2, y + 5.5, { align: 'right' })
    y += 8
  }
  AMOUNT_KEYS.forEach((key) => row(AMOUNT_LABELS[key], rupiah(data.amounts[key])))
  row('Total pemasukan', rupiah(data.income))
  row('Total pengeluaran', rupiah(data.expense))
  row('Saldo akhir', rupiah(data.closing), true)
  y += 5
  if (data.donorList.length) {
    paragraph('Daftar donatur', 12, true)
    data.donorList.forEach((donor) => paragraph(donor))
  }
  if (data.goal > 0n || data.raised > 0n || data.goalName) {
    paragraph(data.goalName || 'Penggalangan dana masjid', 12, true)
    paragraph(`Target: ${rupiah(data.goal)} | Terkumpul: ${rupiah(data.raised)}`)
    if (data.goal > 0n) {
      room(15)
      const progress =
        Number(
          (data.raised * 10_000n) / data.goal > 10_000n
            ? 10_000n
            : (data.raised * 10_000n) / data.goal,
        ) / 10_000
      doc.setDrawColor(130)
      doc.rect(margin, y, width, 5)
      doc.setFillColor(22, 101, 52)
      if (progress > 0) doc.rect(margin, y, width * progress, 5, 'F')
      y += 9
      paragraph(`${(progress * 100).toFixed(1)}% dari target`)
    }
  }
  paragraph('Naskah maklumat enam poin', 12, true)
  data.points.forEach((point) => {
    const [heading, ...body] = point.split('\n')
    room(18)
    paragraph(heading, 11, true)
    paragraph(body.join('\n'))
  })
  doc.save(`Maklumat-Jumat-${data.date}.pdf`)
}
