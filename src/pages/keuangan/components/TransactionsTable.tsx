// Transaction table body + pagination. Port of the row building in `renderTable`.
// Drafts (admin and staff only) get a muted "Draf" chip after the type chip (doc §1.2.8).
import { ManagementButton } from '@/components/management/ManagementButton'
import type { ITransaction } from '@/interfaces/portal.interfaces'
import { useControlVisible } from '@/store/useManagementStore'
import { rupiah } from '@/utils/accounting'
import type { ITablePage } from '../hooks/useTransactionsPage'
import { dayKey, isExcluded } from '../utils/finance'

const transactionDate = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
})

function Row({
  tx,
  number,
  excludedNames,
}: {
  tx: ITransaction
  number: number
  excludedNames: string[]
}) {
  const canEdit = useControlVisible('transactions', 'update')
  const excluded = isExcluded(excludedNames, tx)
  return (
    <tr>
      <td className="n">{String(number)}</td>
      <td>{transactionDate.format(new Date(`${dayKey(tx)}T12:00:00+07:00`))}</td>
      <td>
        <span className={`chip ${tx.type === 'in' ? 'in2' : 'out2'}`}>
          {tx.type === 'in' ? 'Pemasukan' : 'Pengeluaran'}
        </span>
        {tx.status === 'draft' ? <span className="chip muted">Draf</span> : null}
        <span className="sub">{tx.description}</span>
      </td>
      <td>{tx.via}</td>
      <td>
        <span className={`chip${excluded ? ' ex' : ''}`}>{tx.category}</span>
        {excluded ? <span className="sub">Tidak Dihitung</span> : null}
      </td>
      <td className={`num ${tx.type === 'in' ? 'income' : 'expense'}`}>
        {`${tx.type === 'in' ? '+' : '−'}${rupiah(tx.amount)}`}
      </td>
      <td
        data-management-collection="transactions"
        data-management-action="update"
        hidden={!canEdit}
      >
        <ManagementButton
          className="button o s"
          action="edit"
          collection="transactions"
          itemId={tx.id}
        >
          Ubah
        </ManagementButton>
      </td>
    </tr>
  )
}

export function TransactionRows({
  table,
  page,
  pageSize,
  excludedNames,
}: {
  table: ITablePage
  page: number
  pageSize: number
  excludedNames: string[]
}) {
  if (table.phase === 'loading') return <tbody id="finance-rows"></tbody>
  if (table.phase === 'error') {
    return (
      <tbody id="finance-rows">
        <tr>
          <td colSpan={7}>{`Transaksi gagal dimuat: ${table.error}`}</td>
        </tr>
      </tbody>
    )
  }
  return (
    <tbody id="finance-rows">
      {table.rows.map((tx, index) => (
        <Row
          key={tx.id}
          tx={tx}
          number={(page - 1) * pageSize + 1 + index}
          excludedNames={excludedNames}
        />
      ))}
      {table.rows.length ? null : (
        <tr>
          <td colSpan={7}>Tidak ada transaksi yang sesuai.</td>
        </tr>
      )}
    </tbody>
  )
}
