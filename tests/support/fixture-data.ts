// Deterministic Go-shaped dataset for the browser specs. Time is frozen at
// FROZEN_NOW (a Friday), so the banner, prayer card, verse of the week and "next Friday"
// are stable.
export const FROZEN_NOW = '2026-11-13T10:15:00+07:00'

type Row = Record<string, unknown>

export const categories: Row[] = [
  { id: 1, name: 'Saldo Awal', type: 'in', is_excluded: true, sort: 1 },
  { id: 2, name: 'Infaq Jumat', type: 'in', is_excluded: false, sort: 2 },
  { id: 3, name: 'Donasi', type: 'in', is_excluded: false, sort: 3 },
  { id: 4, name: 'Operasional', type: 'out', is_excluded: false, sort: 4 },
  { id: 5, name: 'Kajian', type: 'out', is_excluded: false, sort: 5 },
  { id: 6, name: 'Sarana', type: 'out', is_excluded: false, sort: 6 },
  { id: 7, name: 'Pindah Buku', type: 'both', is_excluded: true, sort: 7 },
]

function tx(
  id: number,
  date: string,
  type: 'in' | 'out',
  via: 'BRI' | 'CASH',
  amount: number,
  category: string,
  description: string,
  status = 'published',
): Row {
  return { id, date, type, via, amount: String(amount), category, description, status }
}

export const transactions: Row[] = [
  tx(1, '2025-01-02', 'in', 'BRI', 40_000_000, 'Saldo Awal', 'Saldo awal rekening'),
  tx(2, '2025-01-02', 'in', 'CASH', 3_000_000, 'Saldo Awal', 'Saldo awal kas'),
  tx(3, '2025-06-06', 'in', 'CASH', 2_150_000, 'Infaq Jumat', 'Kotak infaq Jumat'),
  tx(4, '2025-09-12', 'out', 'BRI', 850_000, 'Operasional', 'Listrik dan air'),
  tx(5, '2025-12-19', 'in', 'BRI', 5_000_000, 'Donasi', 'Donasi renovasi'),
  ...Array.from({ length: 11 }, (_, index) => {
    const month = String(index + 1).padStart(2, '0')
    return [
      tx(
        100 + index * 4,
        `2026-${month}-06`,
        'in',
        'CASH',
        2_000_000 + index * 125_000,
        'Infaq Jumat',
        `Infaq Jumat bulan ${month}`,
      ),
      tx(
        101 + index * 4,
        `2026-${month}-10`,
        'out',
        'BRI',
        600_000 + index * 40_000,
        'Operasional',
        `Operasional bulan ${month}`,
      ),
      tx(
        102 + index * 4,
        `2026-${month}-15`,
        'out',
        'CASH',
        250_000 + index * 10_000,
        index % 2 ? 'Kajian' : 'Sarana',
        `Belanja ${month}`,
      ),
      tx(
        103 + index * 4,
        `2026-${month}-20`,
        'in',
        'BRI',
        1_000_000 + index * 50_000,
        'Donasi',
        `Donasi donatur ${month}`,
      ),
    ]
  }).flat(),
  tx(200, '2026-11-12', 'out', 'BRI', 2_500_000, 'Pindah Buku', 'Pindah ke kas'),
  tx(201, '2026-11-12', 'in', 'CASH', 2_500_000, 'Pindah Buku', 'Dari rekening'),
]

/** Visible only with a token (Go anonymous reads are published-only). */
export const draftTransaction: Row = tx(
  300,
  '2026-11-13',
  'in',
  'BRI',
  9_999_000,
  'Donasi',
  'Draf donasi besar',
  'draft',
)

export const kajian: Row[] = [
  {
    id: 1,
    date: '2026-11-13',
    time_label: 'Ba’da Maghrib',
    speaker: 'Ust. Ahmad',
    topic: 'Tafsir Al-Kahfi',
    sort: 1,
  },
  {
    id: 2,
    date: '2026-11-16',
    time_label: 'Ba’da Zuhur',
    speaker: 'Ust. Budi',
    topic: 'Fiqih Muamalah',
    sort: 1,
  },
  {
    id: 3,
    date: '2026-11-20',
    time_label: 'Ba’da Isya',
    speaker: 'Ust. Candra',
    topic: 'Sirah Nabawiyah',
    sort: 2,
  },
  {
    id: 4,
    date: '2026-10-01',
    time_label: 'Pagi',
    speaker: 'Ust. Lalu',
    topic: 'Sudah lewat',
    sort: 1,
  },
  {
    id: 5,
    date: null,
    time_label: 'Ba’da Ashar',
    speaker: 'Ust. Dedi',
    topic: 'Jadwal belum pasti',
    sort: null,
  },
]

export const khotib: Row[] = [
  { id: 1, date: '2026-11-06', khotib_name: 'Ust. Fajar', notes: '' },
  { id: 2, date: '2026-11-13', khotib_name: 'Ust. Gilang', notes: 'Imam: Ust. Hasan' },
  { id: 3, date: '2026-11-20', khotib_name: 'Ust. Irfan', notes: '' },
  { id: 4, date: '2026-11-27', khotib_name: 'Ust. Joko', notes: 'Tema: Syukur' },
  { id: 5, date: '2026-12-04', khotib_name: 'Ust. Kurnia', notes: '' },
]

/** The registered khotibs (`/items/khotibs`): every scheduled name. */
export const khotibs: Row[] = khotib.map((row) => ({ id: row.id, name: row.khotib_name }))

export const verses: Row[] = [
  {
    id: 1,
    arabic: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    translation: 'Sesungguhnya bersama kesulitan ada kemudahan.',
    reference: 'QS. Al-Insyirah: 6',
    week_order: 0,
  },
  {
    id: 2,
    arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ',
    translation: 'Maka ingatlah kepada-Ku, niscaya Aku ingat kepadamu.',
    reference: 'QS. Al-Baqarah: 152',
    week_order: 1,
  },
  {
    id: 3,
    arabic: 'وَأَقِيمُوا الصَّلَاةَ',
    translation: 'Dan dirikanlah salat.',
    reference: 'QS. Al-Baqarah: 43',
    week_order: 2,
  },
]

export const settings: Row = {
  mosque_name: 'Al-Hakam',
  mosque_subtitle: null,
  address: null,
  youtube_url: null,
  hijri_offset: 0,
  last_updated: '2026-11-12',
  prayer_lat: null,
  prayer_lng: null,
}

/** What Go returns to staff: the content collections in full, app settings read-only. */
export const staffPermissions = () => ({
  ...adminPermissions,
  app_settings: Object.fromEntries(
    ['create', 'read', 'update', 'delete'].map((action) => [
      action,
      action === 'read' ? { access: 'full', fields: ['*'] } : { access: 'none' },
    ]),
  ),
})

/** Accounts for `/users`; `admin-user` is the signed-in account of the specs. */
export const users: Row[] = [
  {
    id: 'admin-user',
    email: 'admin@example.test',
    name: 'Ketua DKM',
    role: 'admin',
    is_active: true,
  },
  {
    id: 'staff-user',
    email: 'bendahara@example.test',
    name: 'Bendahara',
    role: 'staff',
    is_active: true,
  },
  { id: 'old-user', email: 'lama@example.test', name: null, role: 'staff', is_active: false },
]

export const adminPermissions = Object.fromEntries(
  [
    'transactions',
    'categories',
    'kajian_schedules',
    'khotib_schedules',
    'khotibs',
    'weekly_verses',
    'app_settings',
  ].map((collection) => [
    collection,
    Object.fromEntries(
      ['create', 'read', 'update', 'delete'].map((action) => [
        action,
        { access: 'full', fields: ['*'] },
      ]),
    ),
  ]),
)
