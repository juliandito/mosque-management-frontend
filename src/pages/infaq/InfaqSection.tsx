// #infaq: port of InfaqSection.astro (markup verbatim; its styles live in global.css).
import { useRef } from 'react'
import { Link } from 'react-router-dom'
import type { ISectionProps } from '@/constants/ViewConstants'
import { QrisSvg } from './components/QrisSvg'
import { useInfaqActions } from './hooks/useInfaqActions'

const particles = [
  ['8%', '0.0s', '14px', '✦'],
  ['20%', '-2.5s', '10px', '◆'],
  ['33%', '-5.0s', '16px', '✦'],
  ['47%', '-1.2s', '11px', '◆'],
  ['60%', '-3.8s', '15px', '✦'],
  ['73%', '-6.0s', '10px', '◆'],
  ['86%', '-2.0s', '14px', '✦'],
  ['94%', '-4.5s', '11px', '◆'],
] as const

export function InfaqSection({ hidden }: ISectionProps) {
  const qrRef = useRef<SVGSVGElement>(null)
  const { copyAccount, saveQr } = useInfaqActions(qrRef)

  return (
    <section id="infaq" hidden={hidden}>
      <div className="ih">
        {particles.map(([left, delay, size, glyph]) => (
          <i key={left} className="pt" style={{ left, animationDelay: delay, fontSize: size }}>
            {glyph}
          </i>
        ))}
        <small>INFAQ DAN SEDEKAH</small>
        <h2>Infaq/Sedekah</h2>
        <p>
          Mari ikut memakmurkan masjid. Setiap kebaikan Anda dikelola secara transparan dan dapat
          dipantau di menu Keuangan.
        </p>
        <div className="ar" lang="ar" dir="rtl">
          وَمَا أَنْفَقْتُمْ مِنْ شَيْءٍ فَهُوَ يُخْلِفُهُ ۖ وَهُوَ خَيْرُ الرَّازِقِينَ
        </div>
        <div className="tr">
          "Apa saja yang kamu infakkan, Allah akan menggantinya, dan Dialah pemberi rezeki yang
          terbaik." <b>QS. Saba': 39</b>
        </div>
      </div>

      <div className="qx">
        <div className="qx-i">
          <span className="bdg">QRIS</span>
          <small>SCAN DAN BERINFAQ</small>
          <h3>Infaq via QRIS</h3>
          <p>Scan dengan aplikasi mobile banking atau e-wallet apa pun yang mendukung QRIS.</p>
          <ol className="qs">
            <li>
              <b>1</b>Buka aplikasi pembayaran Anda
            </li>
            <li>
              <b>2</b>Pilih Scan QRIS, lalu arahkan ke kode QR
            </li>
            <li>
              <b>3</b>Masukkan nominal infaq, lalu bayar
            </li>
          </ol>
          <div className="qm">
            <span>Nama Penerima</span>
            <b>DKM AL-HAKAM BPH MIGAS</b>
            <span>NMID : ID1022150936766</span>
          </div>
        </div>
        <div className="qr-c">
          <div className="qr-f">
            <QrisSvg ref={qrRef} />
          </div>
          <div className="qr-l">
            <span>QRIS</span>
            <span>GPN</span>
          </div>
          <button className="btn" id="qrs-btn" onClick={saveQr}>
            Simpan Gambar QR
          </button>
          <p className="qn">
            Membuka halaman ini di HP yang sama? Simpan gambar QR, lalu unggah dari galeri di
            aplikasi pembayaran Anda.
          </p>
        </div>
      </div>

      <div className="or">
        <span>atau transfer bank</span>
      </div>

      <div className="bk">
        <div className="bk-h">
          <small>TRANSFER BANK</small>
          <b>Rekening BRI</b>
          <span className="bk-lg">
            <img alt="Logo Bank BRI" src="/bri-logo.png" />
          </span>
          <svg className="bk-w" viewBox="0 0 800 60" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 30Q50 6 100 30T200 30T300 30T400 30T500 30T600 30T700 30T800 30V60H0z" />
          </svg>
        </div>
        <div className="bk-b">
          <span className="bk-l">Nomor Rekening</span>
          <button
            className="bk-n"
            id="copy-rek-btn"
            aria-label="Salin nomor rekening 037801002324306"
            onClick={copyAccount}
          >
            <b id="brin">0378 0100 2324 306</b>
            <span className="bk-c">Salin</span>
          </button>
          <span className="bk-l">Atas Nama</span>
          <b className="bk-o">DKM Al Hakam BPH Migas</b>
          <span className="bk-hint">
            Ketuk kotak nomor untuk menyalin, lalu tempel di aplikasi bank Anda.
          </span>
        </div>
      </div>

      <p className="inote">
        Sebelum mengirim, pastikan nama penerima yang tampil adalah <b>DKM Al-Hakam BPH Migas</b>.
        Rincian penggunaan dana dapat dilihat di menu <Link to="/keuangan">Keuangan</Link>.
      </p>
    </section>
  )
}
