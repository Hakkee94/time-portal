// Only static fragments from another tagged template may bypass escaping.
class Fragment {
  readonly html: string
  constructor(markup: string) {
    this.html = markup
  }
  toString() {
    return this.html
  }
}
export type Html = Fragment
function encode(value: unknown): string {
  if (value == null || value === false) return ''
  if (Array.isArray(value)) return value.map(encode).join('')
  if (value instanceof Fragment) return value.html
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
export function h(strings: TemplateStringsArray, ...values: unknown[]) {
  let out = strings[0]
  for (let i = 0; i < values.length; i++) out += encode(values[i]) + strings[i + 1]
  return new Fragment(out)
}
