// Helpers for components/ui/SearchableSelect.tsx.
import type { Locator } from '@playwright/test'

/** The open list of a searchable select. */
export function choices(input: Locator): Locator {
  return input.page().getByRole('listbox', { name: 'Pilihan' }).getByRole('option')
}

/** Opens the list, types the search and clicks the option with exactly this label. */
export async function pick(input: Locator, label: string, search = label): Promise<void> {
  await input.click()
  await input.fill(search)
  await choices(input).filter({ hasText: label }).first().click()
}
