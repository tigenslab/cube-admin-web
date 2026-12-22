import katex from 'katex'

type TextPart = { kind: 'text'; value: string } | { kind: 'math'; html: string }

/** Interpret only delimited math; surrounding text is rendered by Vue as text. */
export function renderMathParts(text: string): TextPart[] {
  const parts: TextPart[] = []
  const pattern = /(\\{1,2})(\(|\[)([\s\S]*?)\1([)\]])/g
  let end = 0
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0
    if (start > end) parts.push({ kind: 'text', value: text.slice(end, start) })
    const raw = match[0]
    const opener = match[2]
    const closer = match[4]
    const expression = match[1]!.length === 2 ? match[3]!.replaceAll('\\\\', '\\') : match[3]!
    try {
      if ((opener === '(' && closer !== ')') || (opener === '[' && closer !== ']')) throw new Error('Mismatched delimiters')
      parts.push({ kind: 'math', html: katex.renderToString(expression, {
        displayMode: opener === '[', throwOnError: true, trust: false, strict: 'ignore', maxExpand: 500,
      }) })
    } catch {
      parts.push({ kind: 'text', value: raw })
    }
    end = start + raw.length
  }
  if (end < text.length) parts.push({ kind: 'text', value: text.slice(end) })
  return parts
}
