// View registry: drives hash routing, the <main> sections and the bottom nav.
// To add a view: create `pages/<view>/<View>Section.tsx` rendering `<section id=... hidden=...>`,
// then add one entry here (order = DOM order = nav order).
import type { ComponentType } from 'react'
import { DashboardIcon, InfaqIcon, KeuanganIcon, KhotibIcon } from '@/components/layout/NavIcons'
import { DashboardSection } from '@/pages/dashboard/DashboardSection'
import { InfaqSection } from '@/pages/infaq/InfaqSection'
import { KeuanganSection } from '@/pages/keuangan/KeuanganSection'
import { KhotibSection } from '@/pages/khotib/KhotibSection'

export interface ISectionProps {
  hidden: boolean
}

export interface IView {
  id: string
  label: string
  Icon: ComponentType
  Component: ComponentType<ISectionProps>
}

export const VIEWS = [
  { id: 'dashboard', label: 'Dashboard', Icon: DashboardIcon, Component: DashboardSection },
  { id: 'keuangan', label: 'Keuangan', Icon: KeuanganIcon, Component: KeuanganSection },
  { id: 'khotib', label: 'Khotib', Icon: KhotibIcon, Component: KhotibSection },
  { id: 'infaq', label: 'Infaq/Sedekah', Icon: InfaqIcon, Component: InfaqSection },
] as const satisfies readonly IView[]

export type TViewId = (typeof VIEWS)[number]['id']

export const DEFAULT_VIEW: TViewId = 'dashboard'

export function isViewId(value: string): value is TViewId {
  return VIEWS.some((view) => view.id === value)
}
