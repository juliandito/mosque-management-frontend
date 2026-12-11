// "Pemasukan per Sumber" / "Pengeluaran per Klasifikasi". Port of `drawCategories`.
import { rupiah } from '@/utils/accounting'
import type { ICategoryShare } from '../utils/finance'

const percent = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })

export function CategoryBreakdown({
  id,
  rows,
  color,
}: {
  id: string
  rows: ICategoryShare[]
  color: string
}) {
  return (
    <div id={id}>
      {rows.map(({ category, value, percentage }) => (
        <div key={category} className="finance-month-row">
          <span>{category}</span>
          <span className="finance-bar-track">
            <span
              className="finance-bar"
              style={{ width: `${percentage}%`, backgroundColor: color }}
            ></span>
          </span>
          <span className="finance-category-amount">{`${rupiah(value)} · ${percent.format(percentage)}%`}</span>
        </div>
      ))}
      {rows.length ? null : (
        <p className="muted">Tidak ada transaksi yang dihitung pada periode ini.</p>
      )}
    </div>
  )
}
