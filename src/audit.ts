import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { load } from './catalog.ts'
import { index, key, periodMatch, selectedArt, sources, yearSlug } from './domain.ts'

const m = load()
const all = index(m.cities),
  items = m.gallery.items
const target: Record<string, number[]> = JSON.parse(readFileSync('content/target.json', 'utf8'))
const expected = Object.entries(target).flatMap(([slug, years]) =>
  years.map((y) => `${slug}/${yearSlug(y)}`),
)
const ids = new Set(all.map((i) => i.id))
const missing = expected.filter((id) => !ids.has(id))
const refs = new Set<string>()
const warnings: string[] = [],
  errors: string[] = []
const seenFacts = new Map<string, string>(),
  seenImages = new Map<string, string>()
const ledger = all.map(({ c, j }) => {
  const id = key(c, j)
  const links = sources(j)
  for (const s of links) {
    const url = new URL(s.url)
    if (url.username || url.password || /token|secret|api_key|signature/i.test(url.search))
      errors.push(`${id}: private URL?`)
    if (url.protocol !== 'https:') warnings.push(`${id}: not HTTPS: ${url.host}`)
    refs.add(s.url)
  }
  for (const fact of [...j.facts, ...(j.events || [])]) {
    const before = seenFacts.get(fact.text.ru)
    if (before) warnings.push(`${id}: same assertion as ${before}`)
    seenFacts.set(fact.text.ru, id)
  }
  for (const text of [
    j.summary,
    j.daily,
    ...j.facts.map((f) => f.text),
    ...(j.events?.map((e) => e.text) || []),
  ]) {
    if (!/[А-яЁё]/.test(text.ru) || !/[A-Za-z]/.test(text.en) || /[А-яЁё]/.test(text.en))
      warnings.push(`${id}: check bilingual prose`)
  }
  // A numeral in unsourced prose is a review signal, not proof of historical error.
  const evidence = [
    ...j.facts.map((f) => f.text.ru),
    ...(j.events?.map((e) => e.text.ru) || []),
    ...(j.prices?.map((p) => p.amount.ru) || []),
    String(j.year),
  ].join(' ')
  const claims = [...new Set((j.summary.ru + ' ' + j.daily.ru).match(/\d+/g) || [])].filter(
    (n) => !evidence.includes(n),
  )
  if (claims.length) warnings.push(`${id}: inspect prose numbers ${claims.join(', ')} against sources`)
  const art = selectedArt(m, c, j)
  const archive = items.filter((a) => a.city === c.slug)
  return {
    id,
    refs: links.length,
    independentHosts: new Set(links.map((s) => new URL(s.url).hostname.replace(/^www\./, ''))).size,
    facts: j.facts.length,
    events: j.events?.length || 0,
    prices: j.prices?.length || 0,
    art: art.id,
    cover:
      art.kind === 'plate' ? 'modern locator' : periodMatch(art, j) ? 'dated view' : 'different date',
    archive: archive.length,
    listedForYear: archive.filter((a) => a.years.includes(j.year)).length,
  }
})
for (const a of items) {
  const bytes = readFileSync('public' + a.path)
  if (!/^(?:CC0|Public domain|CC BY(?:-SA)?|PDM)/i.test(a.license))
    errors.push(`${a.id}: unreviewed license label`)
  if (/^CC BY/.test(a.license) && !a.licenseUrl) errors.push(`${a.id}: missing CC attribution link`)
  if (!a.thumb) warnings.push(`${a.id}: missing responsive edition`)
  if (a.thumb && statSync('public' + a.thumb).size < 500) errors.push(`${a.id}: implausible thumbnail`)
  if (a.path.endsWith('.webp') && bytes.subarray(8, 12).toString() !== 'WEBP')
    errors.push(`${a.id}: not WebP`)
  const hash = createHash('sha256').update(bytes).digest('hex')
  if (seenImages.has(hash)) warnings.push(`${a.id}: identical pixels file with ${seenImages.get(hash)}`)
  seenImages.set(hash, a.id)
}
const summary = {
  cities: m.cities.length,
  journeys: all.length,
  missing,
  assertions: ledger.reduce((n, j) => n + j.facts, 0),
  uniqueSourceUrls: refs.size,
  sourceHosts: new Set([...refs].map((url) => new URL(url).hostname.replace(/^www\./, ''))).size,
  singleHostJourneys: ledger.filter((j) => j.independentHosts === 1).length,
  events: ledger.reduce((n, j) => n + j.events, 0),
  prices: ledger.reduce((n, j) => n + j.prices, 0),
  journeysWithPrices: ledger.filter((j) => j.prices).length,
  journeysWithEvents: ledger.filter((j) => j.events).length,
  archiveRecords: items.length,
  uniqueArchiveFiles: seenImages.size,
  citiesWithArchive: new Set(items.map((a) => a.city)).size,
  yearLinkedJourneys: ledger.filter((j) => j.listedForYear > 0).length,
  coverTypes: Object.fromEntries(
    ['modern locator', 'dated view', 'different date'].map((k) => [
      k,
      ledger.filter((j) => j.cover === k).length,
    ]),
  ),
  comparisons: m.gallery.comparisons.length,
  aligned: m.gallery.comparisons.filter((p) => p.aligned).length,
  warnings: warnings.length,
  errors: errors.length,
}
if (process.argv.includes('--save')) {
  mkdirSync('docs/evidence', { recursive: true })
  writeFileSync(
    'docs/evidence/catalog.json',
    JSON.stringify(
      {
        scope:
          'Structural audit only. A reference is not a validation of a claim. Image-year matches use recorded dates; no historic scene is inferred from a modern locator.',
        summary,
        warnings,
        errors,
        ledger,
      },
      null,
      2,
    ) + '\n',
  )
}
console.log(summary)
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
}
if (missing.length && process.argv.includes('--release')) {
  console.error('Target catalog incomplete; see content/target.json.')
  process.exitCode = 1
}
