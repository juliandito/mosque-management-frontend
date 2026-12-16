// #kj: upcoming kajian. Port of `renderKajian`/`kajianCard` (Astro scripts/dashboard.ts).
import { ManagementButton } from '@/components/management/ManagementButton'
import type { IKajian } from '@/interfaces/portal.interfaces'
import { useControlVisible, useManagementStore } from '@/store/useManagementStore'
import { usePortalStore } from '@/store/usePortalStore'
import { dayLabel } from '@/utils/dates'

function KajianCard({ item, date }: { item: IKajian; date: string | null }) {
  // Undated rows are only actionable for managers: the card stays hidden until the session may
  // update kajian_schedules, and the whole card opens the editor.
  const canEdit = useControlVisible('kajian_schedules', 'edit')
  const rows = [
    ['Tanggal', date ? dayLabel(date) : 'Belum diisi'],
    ['Waktu', item.time || '—'],
    ['Pemateri', item.speaker || 'Pemateri akan diumumkan'],
    ['Tema', item.theme || 'Kajian rutin'],
  ]
  const undatedProps = date
    ? {}
    : {
        hidden: !canEdit,
        'data-management-action': 'edit',
        'data-management-collection': 'kajian_schedules',
        'data-management-id': String(item.id),
        title: 'Jadwal ini belum memiliki tanggal. Klik untuk melengkapinya.',
        onClick: () =>
          useManagementStore
            .getState()
            .trigger({ action: 'edit', collection: 'kajian_schedules', id: item.id }),
      }
  return (
    <div className={date ? 'kajian-card' : 'kajian-card is-undated'} {...undatedProps}>
      <dl className="kajian-details">
        {rows.map(([label, value]) => [
          <dt key={`${label}-t`}>{label}</dt>,
          <dd key={`${label}-d`}>{value}</dd>,
        ])}
      </dl>
      <ManagementButton
        className="button o s"
        action="edit"
        collection="kajian_schedules"
        itemId={item.id}
        onClick={(event) => {
          // The card itself is also a trigger for undated rows: open once.
          if (!date) event.stopPropagation()
        }}
      >
        {date ? 'Ubah' : 'Lengkapi'}
      </ManagementButton>
    </div>
  )
}

export function KajianList({ date }: { date: string }) {
  const schedules = usePortalStore((store) => store.state.kajian)
  // normalize() already orders schedules by date with undated rows last.
  const agenda = schedules.filter((item) => item.date !== null && item.date >= date)
  const undated = schedules.filter((item) => item.date === null)
  return (
    <div id="kj" className="kajian-list">
      {agenda.length ? (
        agenda.map((item) => <KajianCard key={item.id} item={item} date={item.date} />)
      ) : (
        <p className="empty-state">Belum ada jadwal kajian mendatang.</p>
      )}
      {undated.map((item) => (
        <KajianCard key={item.id} item={item} date={null} />
      ))}
    </div>
  )
}
