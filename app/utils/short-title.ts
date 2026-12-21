type TitledItem = {
  title?: unknown
  short_titles?: unknown
  metadata?: Record<string, unknown>
}

export function shortTitle(item: TitledItem | null | undefined): string | undefined {
  const candidates = [item?.short_titles, item?.metadata?.short_titles]
  for (const value of candidates) {
    if (!Array.isArray(value)) continue
    for (let index = value.length - 1; index >= 0; index--) {
      if (typeof value[index] === 'string' && value[index].trim()) return value[index].trim()
    }
  }
  return undefined
}

export function displayShortTitle(item: TitledItem | null | undefined, fallback: string): string {
  return shortTitle(item) || (typeof item?.title === 'string' && item.title.trim() ? item.title : fallback)
}
