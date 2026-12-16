// #ch: monthly income/expense lines. Port of `drawTrend` (same SVG nodes, same order).
import { rupiah } from '@/utils/accounting'
import { MONTHS } from '../utils/finance'

const compact = new Intl.NumberFormat('id-ID', { notation: 'compact' })

export function TrendChart({
  year,
  income,
  expense,
}: {
  year: string
  income: bigint[]
  expense: bigint[]
}) {
  const maximum = income.concat(expense).reduce((max, value) => (value > max ? value : max), 1n)
  const position = (value: bigint) => Number((value * 188n) / maximum)
  return (
    <div id="ch" className="finance-chart" aria-live="polite">
      <svg
        viewBox="0 0 760 270"
        role="img"
        aria-label={`Tren keuangan Januari sampai Desember ${year}`}
      >
        <title>{`Pemasukan dan pengeluaran bulanan ${year}`}</title>
        {[0, 1, 2, 3, 4].flatMap((tick) => {
          const y = 225 - tick * 47
          return [
            <line
              key={`l${tick}`}
              x1="95"
              x2="735"
              y1={String(y)}
              y2={String(y)}
              stroke="var(--ln)"
            />,
            <text
              key={`t${tick}`}
              x="88"
              y={String(y + 4)}
              textAnchor="end"
              fontSize="10"
              fill="var(--mu)"
            >
              {compact.format((maximum * BigInt(tick)) / 4n)}
            </text>,
          ]
        })}
        {(
          [
            [income, 'var(--in)'],
            [expense, 'var(--out)'],
          ] as const
        ).flatMap(([values, color], series) => [
          <polyline
            key={`p${series}`}
            points={values
              .map((value, index) => `${105 + index * 56},${225 - position(value)}`)
              .join(' ')}
            fill="none"
            stroke={color}
            strokeWidth="3"
          />,
          ...values.map((value, index) => (
            <circle
              key={`c${series}-${index}`}
              cx={String(105 + index * 56)}
              cy={String(225 - position(value))}
              r="4"
              fill={color}
            >
              <title>{`${MONTHS[index]}: ${rupiah(value)}`}</title>
            </circle>
          )),
        ])}
        {MONTHS.map((month, index) => (
          <text
            key={month}
            x={String(105 + index * 56)}
            y="250"
            textAnchor="middle"
            fontSize="12"
            fill="var(--mu)"
          >
            {month}
          </text>
        ))}
      </svg>
    </div>
  )
}
