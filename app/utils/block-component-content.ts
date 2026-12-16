export function contentText(value: unknown): string {
  if (typeof value !== 'string') return ''
  if (import.meta.server) return value.replace(/<[^>]*>/g, '').trim()
  const template = document.createElement('template')
  template.innerHTML = value.replace(/<(?:br\b[^>]*|\/(?:p|div|li)\s*)>/gi, '$&\n')
  return (template.content.textContent || '').trim()
}
