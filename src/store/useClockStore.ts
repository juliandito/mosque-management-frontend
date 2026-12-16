// One shared one-second clock (Astro dashboard ran a single `tick` interval). Components
// select what they need: the Jakarta calendar date changes once a day, the time every second.
import { create } from 'zustand'
import { jakartaParts } from '@/utils/islamic-dates'

interface IClockStore {
  now: number
}

export const useClockStore = create<IClockStore>()(() => ({ now: Date.now() }))

let timer = 0
let users = 0

/** Starts the interval while at least one component needs it. */
export function retainClock(): () => void {
  users++
  if (users === 1) {
    useClockStore.setState({ now: Date.now() })
    timer = window.setInterval(() => useClockStore.setState({ now: Date.now() }), 1000)
  }
  return () => {
    users--
    if (users === 0) window.clearInterval(timer)
  }
}

export const selectJakartaDate = (state: IClockStore): string =>
  jakartaParts(new Date(state.now)).date
