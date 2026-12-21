import type { IKajian, IKhotib, IRegisteredKhotib } from '@/interfaces/portal.interfaces'
import { khotibNameKey } from '@/services/khotibs.service'

/** How many schedules use this name. */
export function khotibUsage(schedules: readonly Pick<IKhotib, 'name'>[], name: string): number {
  const key = khotibNameKey(name)
  return schedules.filter((schedule) => khotibNameKey(schedule.name) === key).length
}

/** Suggestions for a kajian speaker: everyone who spoke before plus the registered khotibs. */
export function speakerSuggestions(
  kajian: readonly Pick<IKajian, 'speaker'>[],
  khotibs: readonly Pick<IRegisteredKhotib, 'name'>[],
): string[] {
  const names = new Map<string, string>()
  for (const name of [...kajian.map((item) => item.speaker), ...khotibs.map((item) => item.name)]) {
    const key = khotibNameKey(name)
    if (key && !names.has(key)) names.set(key, name.trim())
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b, 'id'))
}
