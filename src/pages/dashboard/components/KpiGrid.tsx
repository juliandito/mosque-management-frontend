import { rupiah } from '@/utils/accounting'
import { monthLabel } from '@/utils/dates'

interface IKpiGridProps {
  date: string
  bri: bigint
  cash: bigint
  income: bigint
  expense: bigint
}

export function KpiGrid({ date, bri, cash, income, expense }: IKpiGridProps) {
  const month = monthLabel(new Date(`${date}T12:00:00+07:00`))
  return (
    <div className="kpi-grid grid">
      <article className="card">
        <div className="l">
          <i className="dot bank-icon"></i>Saldo Rekening BRI
        </div>
        <div id="dashboard-bri" className="v">
          {rupiah(bri)}
        </div>
      </article>
      <article className="card">
        <div className="l">
          <i className="dot cash-icon"></i>Saldo Uang Cash
        </div>
        <div id="dashboard-cash" className="v">
          {rupiah(cash)}
        </div>
      </article>
      <article className="card">
        <div className="l">
          <i className="dot income-icon"></i>
          <span id="dashboard-income-month">{`Pemasukan ${month}`}</span>
        </div>
        <div id="dashboard-income" className="v in">
          {rupiah(income)}
        </div>
      </article>
      <article className="card">
        <div className="l">
          <i className="dot expense-icon"></i>
          <span id="dashboard-expense-month">{`Pengeluaran ${month}`}</span>
        </div>
        <div id="dashboard-expense" className="v out">
          {rupiah(expense)}
        </div>
      </article>
    </div>
  )
}
