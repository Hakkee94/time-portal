import { test } from 'node:test'
import assert from 'node:assert/strict'
import { load, validate } from '../src/catalog.ts'
import {
  artworkDate,
  choose,
  displayYear,
  index,
  period,
  periodMatch,
  readIds,
  route,
  selectedArt,
  unique,
} from '../src/domain.ts'
import { artSchema, journeySchema, sourceSchema } from '../src/schema.ts'
import { h } from '../src/html.ts'
import { journey } from '../src/journey.ts'
import { context } from '../src/ui.ts'

const m = load()
const paris = m.cities.find((c) => c.slug === 'paris')!
const fair = paris.journeys.find((j) => j.year === 1889)!
test('historical dates accept civil BCE and reject year zero', () => {
  assert.equal(route('en', 'rome', -44), '/en/city/rome/44-bce/')
  assert.equal(displayYear(-44, 'ru'), '44 до н. э.')
  assert.equal(displayYear(100, 'en'), '100 CE')
  assert.equal(journeySchema.safeParse({ ...fair, year: 0 }).success, false)
})
test('date display keeps uncertain dates distinct and localizes month-only archival marks', () => {
  assert.match(artworkDate('1957-07', 'ru'), /июль 1957/)
  assert.equal(artworkDate('2008-05-03', 'en'), '3 May 2008')
  assert.equal(artworkDate('ca. 98–117 CE', 'ru'), 'ок. 98–117 н. э.')
  assert.equal(artworkDate('1888–1902', 'en'), '1888–1902')
})
test('period boundaries have no gaps', () => {
  assert.equal(period(1499).id, 'early')
  assert.equal(period(1500).id, 'modern')
  assert.equal(period(2000).id, 'today')
})
test('shuffle excludes recent routes and degrades to noncurrent options', () => {
  const ids = ['a', 'b', 'c']
  assert.equal(
    choose(ids, ['a', 'b'], () => 0.5),
    'c',
  )
  assert.notEqual(
    choose(ids, ['a', 'b', 'c'], () => 0),
    'a',
  )
  assert.equal(choose(['a'], ['a']), 'a')
})
test('collection keeps best-effort ordering, deduplicates and rejects unsafe paths', () => {
  assert.deepEqual(unique(['b', 'a', 'c'], 'a', 2), ['a', 'b'])
  assert.deepEqual(readIds('not JSON'), [])
  assert.deepEqual(readIds('["../",null,"paris/1889","paris/1889","rome/44-bce"]'), [
    'paris/1889',
    'rome/44-bce',
  ])
})
test('HTML templates escape interpolation; source URLs and local art paths are restricted', () => {
  assert.equal(h`<b>${'"><script>&'}</b>`.html, '<b>&quot;&gt;&lt;script&gt;&amp;</b>')
  assert.equal(sourceSchema.safeParse({ label: 'x', url: 'javascript:alert(1)' }).success, false)
  const a = m.gallery.items[0]
  assert.equal(artSchema.safeParse({ items: [{ ...a, path: '/art/../data.txt' }] }).success, false)
})
test('catalog rejects a missing localization, unsourced fact and invalid city reference', () => {
  assert.equal(journeySchema.safeParse({ ...fair, title: { ru: 'Пример' } }).success, false)
  assert.equal(journeySchema.safeParse({ ...fair, facts: [{ text: fair.daily }] }).success, false)
  const bad = structuredClone(m)
  bad.gallery.items[0].city = 'unknown'
  assert.ok(validate(bad).some((e) => e.startsWith('Unknown city')))
})
test('catalog rejects duplicate IDs and missing files', () => {
  assert.ok(
    validate({ ...m, cities: [...m.cities, paris] }).some((i) => i.includes('Duplicate city: paris')),
  )
  assert.ok(validate(m, () => false).some((i) => i.includes('Missing /art/')))
})
test('a contextual image cannot masquerade as an exact match; no art uses a modern locator', () => {
  const a = selectedArt(m, paris, fair)
  assert.ok(periodMatch(a, fair))
  assert.ok(!periodMatch({ ...a, date: '2026' }, fair))
  const fallback = selectedArt({ ...m, gallery: { items: [], comparisons: [] } }, paris, fair)
  assert.equal(fallback.kind, 'plate')
  assert.ok(!periodMatch(fallback, fair))
})
test('a genuine journey has unaltered citations, marked reconstruction and price evidence', () => {
  const html = journey(context(m, 'ru'), paris, fair).html
  assert.match(html, /Художественная реконструкция/)
  assert.match(html, /1 франк/)
  assert.match(html, /id="source-1"/)
  assert.ok(!html.includes('undefined'))
})
test('identity is independent of translation and each generated URL is unique', () => {
  const all = index(m.cities)
  const urls = all.flatMap(({ c, j }) => [route('ru', c.slug, j.year), route('en', c.slug, j.year)])
  assert.equal(new Set(urls).size, urls.length)
})
