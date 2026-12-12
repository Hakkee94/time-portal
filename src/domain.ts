import type { Art, City, Journey, Lang, Museum, Region, Source } from './schema.ts'

export const featured: [string, number][] = [
  ['paris', 1889],
  ['moscow', 1957],
  ['tokyo', 1964],
  ['rome', 100],
  ['new-york', 1985],
  ['yerevan', 1965],
]
export const periods = [
  { id: 'early', end: 1499, ru: 'До 1500', en: 'Before 1500' },
  { id: 'modern', end: 1799, ru: '1500–1799', en: '1500–1799' },
  { id: 'industrial', end: 1899, ru: '1800–1899', en: '1800–1899' },
  { id: 'first', end: 1949, ru: '1900–1949', en: '1900–1949' },
  { id: 'postwar', end: 1999, ru: '1950–1999', en: '1950–1999' },
  { id: 'today', end: Infinity, ru: 'С 2000', en: 'From 2000' },
]
export function period(year: number) {
  return periods.find((p) => year <= p.end)!
}
export const continents = {
  europe: { ru: 'Европа', en: 'Europe' },
  asia: { ru: 'Азия', en: 'Asia' },
  africa: { ru: 'Африка', en: 'Africa' },
  north: { ru: 'Северная Америка', en: 'North America' },
  south: { ru: 'Южная Америка', en: 'South America' },
  oceania: { ru: 'Океания', en: 'Oceania' },
}
export function region(city: City): Region {
  if (city.region) return city.region
  if (city.lon < -30) return city.lat < 12 ? 'south' : 'north'
  if (city.slug === 'cairo') return 'africa'
  if (city.slug === 'istanbul' || (city.lon > 39 && city.lat < 50)) return 'asia'
  return 'europe'
}

export function yearSlug(y: number) {
  return y < 0 ? `${-y}-bce` : String(y)
}
export function displayYear(y: number, l: Lang) {
  if (y < 0) return l === 'ru' ? `${-y} до н. э.` : `${-y} BCE`
  return y < 500 ? (l === 'ru' ? `${y} н. э.` : `${y} CE`) : String(y)
}
export function route(l: Lang, slug?: string, year?: number) {
  return `${l === 'en' ? '/en' : ''}/${slug ? `city/${slug}/${year ? `${yearSlug(year)}/` : ''}` : ''}`
}
export function key(c: City, j: Journey) {
  return `${c.slug}/${yearSlug(j.year)}`
}
export function index(cities: City[]) {
  return cities.flatMap((c) => c.journeys.map((j) => ({ c, j, id: key(c, j) })))
}

export function plate(c: City): Art {
  return {
    id: `plate-${c.slug}`,
    city: c.slug,
    years: [],
    title: { ru: `${c.name.ru} · современная схема`, en: `${c.name.en} · modern locator map` },
    date: '2026',
    artist: 'Time Portal',
    license: 'Public domain (data)',
    source: 'Natural Earth',
    url: 'https://www.naturalearthdata.com/about/terms-of-use/',
    path: `/art/atlas-${c.slug}.svg`,
    kind: 'plate',
    width: 1600,
    height: 1100,
  }
}
export function periodMatch(a: Art, j: Journey) {
  const printedYear = a.date.match(/\b\d{3,4}\b/)?.[0]
  return (
    a.kind !== 'plate' && a.years.includes(j.year) && (!printedYear || Number(printedYear) === j.year)
  )
}
export function selectedArt(m: Museum, c: City, j?: Journey): Art {
  const works = m.gallery.items.filter((a) => a.city === c.slug && a.width >= 600)
  const primary = featured.find(([slug]) => slug === c.slug)?.[1]
  if (!j) return works.find((a) => primary && a.years.includes(primary)) || works[0] || plate(c)
  const exact = works.filter((a) => periodMatch(a, j))
  if (exact.length) return exact.find((a) => a.width > a.height) || exact[0]
  const contextual = works.find((a) => a.years.includes(j.year))
  if (contextual) return contextual
  if (!works.length) return plate(c)
  const i = c.journeys.indexOf(j)
  // A same-city contextual plate, visibly separated from a period match.
  return works[i % (works.length + 1)] || plate(c)
}
export function sources(j: Journey): Source[] {
  return Array.from(
    new Map(
      [...j.sources, ...j.facts, ...(j.events || []), ...(j.prices || [])].map((s) => [s.url, s]),
    ).values(),
  )
}
export function choose(ids: string[], recent: string[], random = Math.random) {
  const fresh = ids.filter((id) => !recent.includes(id))
  const choices = fresh.length ? fresh : ids.filter((id) => id !== recent[0])
  return choices[Math.floor(random() * choices.length)] ?? ids[0]
}

export function unique(ids: string[], id: string, limit = Infinity) {
  return [id, ...ids.filter((i) => i !== id)].slice(0, limit)
}

export function readIds(raw: string | null) {
  try {
    const parsed: unknown = JSON.parse(raw || '[]')
    return Array.isArray(parsed)
      ? [
          ...new Set(
            parsed.filter(
              (s): s is string => typeof s === 'string' && /^[a-z0-9-]+\/\d+(?:-bce)?$/.test(s),
            ),
          ),
        ]
      : []
  } catch {
    return []
  }
}

export function artworkDate(raw: string, l: Lang) {
  const iso = raw.match(/^(\d{4})-(\d\d)(?:-(\d\d))?$/)
  if (iso) {
    const d = new Date(iso[1] + '-' + iso[2] + '-' + (iso[3] || '01') + 'T00:00:00Z')
    if (!Number.isNaN(d.valueOf()))
      return new Intl.DateTimeFormat(l === 'ru' ? 'ru-RU' : 'en-GB', {
        month: 'long',
        year: 'numeric',
        day: iso[3] ? 'numeric' : undefined,
        timeZone: 'UTC',
      }).format(d)
  }
  return l === 'ru'
    ? raw
        .replace(/^ca?\. /, 'ок. ')
        .replace(' CE', ' н. э.')
        .replace('(NPS catalog)', '(каталог NPS)')
    : raw
}
