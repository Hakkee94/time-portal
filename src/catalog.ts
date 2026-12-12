import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { groupSchema, artSchema, type Museum } from './schema.ts'
import { index } from './domain.ts'

function json(path: string) {
  return JSON.parse(readFileSync(path, 'utf8')) as unknown
}

export function load(root = 'content'): Museum {
  const dir = join(root, 'cities')
  const cities = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((file) => {
      const result = groupSchema.safeParse(json(join(dir, file)))
      if (!result.success) throw new Error(`${file}: ${result.error.message}`)
      return result.data.cities
    })
  for (const c of cities) c.journeys.sort((a, b) => a.year - b.year)
  const manifests = readdirSync(root)
    .filter((f) => /^art(?:-[a-z0-9-]+)?\.json$/.test(f))
    .sort((a, b) => a.length - b.length)
    .map((f) => artSchema.parse(json(join(root, f))))
  const gallery = {
    items: manifests.flatMap((a) => a.items),
    comparisons: manifests.flatMap((a) => a.comparisons),
  }
  const m = { cities, gallery }
  const violations = validate(m)
  if (violations.length) throw new Error(violations.join('\n'))
  return m
}

export function validate({ cities, gallery }: Museum, exists = existsSync) {
  const errors: string[] = []
  function uniqueKeys(name: string, keys: string[]) {
    if (!keys.length) errors.push(`Missing ${name}`)
    const seen = new Set<string>()
    for (const k of keys) {
      if (seen.has(k)) errors.push(`Duplicate ${name}: ${k}`)
      seen.add(k)
    }
  }
  const all = index(cities)
  uniqueKeys(
    'city',
    cities.map((c) => c.slug),
  )
  uniqueKeys(
    'journey',
    all.map((e) => e.id),
  )
  uniqueKeys(
    'artwork',
    gallery.items.map((a) => a.id),
  )
  for (const l of ['ru', 'en'] as const)
    for (const field of ['summary', 'daily'] as const) {
      uniqueKeys(
        `${field} ${l}`,
        all.map(({ j }) => j[field][l].trim().toLowerCase()),
      )
    }
  for (const a of gallery.items) {
    const city = cities.find((c) => c.slug === a.city)
    if (!city) errors.push(`Unknown city for ${a.id}: ${a.city}`)
    for (const y of a.years)
      if (!city?.journeys.some((j) => j.year === y)) errors.push(`Unlinked art: ${a.id} ${y}`)
    for (const file of [a.path, a.thumb])
      if (file && !exists(`public${file}`)) errors.push(`Missing ${file}`)
  }
  for (const pair of gallery.comparisons) {
    if (!all.some(({ c, j }) => c.slug === pair.city && j.year === pair.year))
      errors.push(`Unlinked comparison ${pair.city}/${pair.year}`)
    if (pair.before === pair.after) errors.push(`Identical comparison: ${pair.before}`)
    for (const id of [pair.before, pair.after])
      if (!gallery.items.some((a) => a.id === id && a.city === pair.city))
        errors.push(`Invalid comparison image ${id}`)
  }
  return errors
}
