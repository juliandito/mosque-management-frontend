// #cat: this month's spending by category. Port of `renderCategories`.
import { rupiah } from '@/utils/accounting'

interface ICategoryRow {
  category: string
  amount: bigint | number | string
  percentage: number | string
}

export function CategorySpending({ categories }: { categories: ICategoryRow[] }) {
  return (
    <div id="cat" className="card category-list">
      {categories.length ? (
        categories.map((category) => {
          const percentage = Math.max(0, Math.min(100, Number(category.percentage) || 0))
          return (
            <div key={category.category} className="category-item">
              <div className="category-label">
                <span>{category.category}</span>
                <span className="category-amount">{`${rupiah(category.amount)} · ${Math.round(percentage)}%`}</span>
              </div>
              <div className="category-track">
                <div className="category-fill" style={{ width: `${percentage}%` }}></div>
              </div>
            </div>
          )
        })
      ) : (
        <p className="empty-state">Belum ada pengeluaran bulan ini.</p>
      )}
    </div>
  )
}
