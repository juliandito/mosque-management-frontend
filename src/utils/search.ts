/** Text as compared by searches: no case, accents or apostrophes ("Mu’allim" = "muallim"). */
export function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\p{M}'’‘`´ʼʿʾ]/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** True when every word of the query occurs in the text, in any order. */
export function matchesSearch(text: string, query: string): boolean {
  const key = searchKey(text)
  return searchKey(query)
    .split(' ')
    .every((word) => key.includes(word))
}
