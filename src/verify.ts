import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { load } from './catalog.ts'
import { index } from './domain.ts'

// Offline deployment check. Archive URLs themselves need a separate editorial review.
const root = 'dist'
const prefix = process.env.SITE_PREFIX || ''
const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) =>
  statSync(join(root, f)).isFile(),
)
const m = load()
const issues: string[] = []
let linkCount = 0
const htmlFiles = files.filter((f) => f.endsWith('.html'))
const expected = 2 * (index(m.cities).length + m.cities.length + 4) + 1
if (htmlFiles.length !== expected)
  issues.push(`Expected ${expected} HTML files. Found ${htmlFiles.length}; use a clean build directory.`)
for (const file of files) {
  const name = file.replaceAll('\\', '/')
  if (/(?:^|\/)(?:\.env[^/]*|\.git|node_modules|.*\.(?:pem|key|map))$/i.test(name))
    issues.push('Unexpected public file ' + name)
  if (!/\.(?:html|json|css|js|xml|txt|svg)$/i.test(name)) continue
  const contents = readFileSync(join(root, file), 'utf8')
  if (
    /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}|\bgh[pousr]_[A-Za-z0-9]{30,}|TP_OPENAI_KEY|TP_AI_MODEL/.test(
      contents,
    )
  )
    issues.push('Possible secret/config reference in ' + name)
  if (!name.endsWith('.html')) continue
  const ids = new Set(Array.from(contents.matchAll(/\sid="([^"]+)"/g), (v) => v[1]))
  for (const link of contents.matchAll(/\s(?:href|src|action|data-url|data-full)="([^"]+)"/g)) {
    const target = link[1]
    if (target.startsWith('#')) {
      if (!ids.has(target.slice(1))) issues.push(`${name}: missing anchor ${target}`)
      linkCount++
    } else if (target.startsWith('/')) {
      if (prefix && !target.startsWith(prefix + '/')) issues.push(`${name}: unscoped link ${target}`)
      const path = target.slice(prefix.length).split(/[?#]/)[0]
      const file = join(root, path, path.endsWith('/') ? 'index.html' : '')
      if (path.startsWith('//') || !existsSync(file)) issues.push(`${name}: missing ${path}`)
      linkCount++
    }
  }
  if (/<(?:script|img)[^>]+src="https?:\/\//i.test(contents))
    issues.push(`${name}: external runtime dependency`)
}
if (issues.length) throw new Error(issues.slice(0, 20).join('\n'))
console.log(
  `Checked ${htmlFiles.length} HTML files, ${linkCount} local link/anchor instances and static-output secret patterns. No external runtime scripts or images.`,
)
