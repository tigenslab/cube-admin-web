import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderMathParts } from '../app/utils/math-text.ts'

test('renders workbook-escaped equations and fractions', () => {
  const text = String.raw`Use \\(2x+4\\;=\\;2(x+2),\\;3(a-b)=3a -3b\\), or \\(\\frac{1}{2}\\).`
  const parts = renderMathParts(text)
  assert.equal(parts.filter(part => part.kind === 'math').length, 2)
  assert.match(parts[1].html, /katex/)
  assert.match(parts[3].html, /mfrac/)
  assert.equal(parts[0].value, 'Use ')
})

test('supports normal delimiters and preserves malformed math as text', () => {
  const parts = renderMathParts(String.raw`Value \(\frac{1}{2}\), bad \(\notacommand{x}\) and plain <script>alert(1)</script>`)
  assert.equal(parts[1].kind, 'math')
  assert.ok(parts.some(part => part.kind === 'text' && part.value.includes(String.raw`\notacommand`)))
  assert.ok(parts.some(part => part.kind === 'text' && part.value.includes('<script>')))
})
