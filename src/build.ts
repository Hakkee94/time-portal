import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  cpSync,
  existsSync,
  readdirSync,
  statSync,
} from 'node:fs'
import { dirname, join, resolve, relative } from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'
import { atlas } from './atlas.ts'
import { load } from './catalog.ts'
import { index, artworkDate, periodMatch, displayYear, route, selectedArt, yearSlug } from './domain.ts'
import { h, type Html } from './html.ts'
import { journey } from './journey.ts'
import { about, catalog, cityPage, collection, highlights, home } from './pages.ts'
import { context, footer, header } from './ui.ts'
import type { Art } from './schema.ts'

function siteOrigin() {
  const source =
    process.env.SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : 'http://localhost:4173')
  const url = new URL(source)
  if (
    !/^https?:$/.test(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== '/'
  )
    throw new Error('SITE_URL must be a public HTTP(S) origin, without a path')
  return url.origin
}
const start = performance.now()
const origin = siteOrigin()
const prefix = process.env.SITE_PREFIX || ''
if (prefix && !/^\/[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(prefix))
  throw new Error('SITE_PREFIX must be a slash-prefixed path without a trailing slash')
if (prefix.split('/').some((part) => part === '.' || part === '..'))
  throw new Error('SITE_PREFIX must not contain dot segments')
const m = load()
const { cities, gallery } = m
const all = index(cities)
const ids = all.map((r) => r.id).join(' ')
const online = origin.startsWith('https://') && process.env.VERCEL_ENV !== 'preview'
const out = 'dist'
function write(file: string, body: string | Html) {
  const path = join(out, file)
  mkdirSync(dirname(path), { recursive: true })
  const markup = body.toString()
  // Scope generated web links without changing the route-to-output file mapping.
  const scoped =
    prefix && file.endsWith('.html')
      ? markup
          .replace(/( (?:href|src|action|data-url|data-full)=")\/(?!\/)/g, '$1' + prefix + '/')
          .replace(
            / srcset="([^"]+)"/g,
            (_, value: string) =>
              ' srcset="' + value.replace(/(^|, )\/(?!\/)/g, '$1' + prefix + '/') + '"',
          )
          .replace(
            / data-index="([^"]+)"/g,
            (_, value: string) =>
              ' data-index="' +
              value.replace(/(&quot;(?:src|thumb)&quot;:&quot;)\/(?!\/)/g, '$1' + prefix + '/') +
              '"',
          )
      : markup
  writeFileSync(path, scoped)
}
mkdirSync(`${out}/assets`, { recursive: true })
for (const c of cities) write(`art/atlas-${c.slug}.svg`, atlas(c))
for (const item of gallery.items)
  for (const file of [item.path, item.thumb])
    if (file) {
      mkdirSync(dirname(join(out, file)), { recursive: true })
      copyFileSync(`public${file}`, join(out, file))
    }
copyFileSync('THIRD_PARTY_NOTICES.md', `${out}/credits.txt`)
write('.nojekyll', '')
copyFileSync('public/favicon.svg', `${out}/favicon.svg`)
for (const name of ['manrope', 'cormorant-garamond'])
  cpSync(`node_modules/@fontsource-variable/${name}/LICENSE`, `${out}/fonts/${name}-license.txt`)
const result = await build({
  entryPoints: ['src/browser.ts', 'src/styles.css'],
  entryNames: '[name]-[hash]',
  outdir: `${out}/assets`,
  bundle: true,
  format: 'esm',
  target: ['safari16.4', 'chrome110', 'firefox110'],
  minify: true,
  metafile: true,
  loader: { '.woff2': 'file' },
  legalComments: 'none',
})
const outputs = Object.keys(result.metafile.outputs)
const asset = (ext: string) =>
  '/' + relative(resolve(out), resolve(outputs.find((p) => p.endsWith(ext))!)).replaceAll('\\', '/')
const css = asset('.css'),
  js = asset('.js')
const pages: string[] = []
for (const l of ['ru', 'en'] as const) {
  const x = context(m, l),
    { t, base } = x
  const first = highlights(x)[0]
  const defaultArt =
    gallery.items.find((a) => a.id === 'paris-1889-promenade') || selectedArt(m, first.c, first.j)
  const description = t(
    'Путешествуй по городам мира через архивные фотографии, карты и истории о жизни людей.',
    'Travel through the world’s cities in archival photographs, maps and stories of everyday life.',
  )
  function page(
    slug: string,
    kind: string,
    title: string,
    desc: string,
    body: Html,
    a: Art = defaultArt,
  ) {
    const path = base + slug
    const shareable = kind !== 'collection' && kind !== 'missing'
    if (shareable) pages.push(path)
    const titleText = `${title} · Time Portal`
    write(
      kind === 'missing' ? '404.html' : path + 'index.html',
      h`<!doctype html>
<html lang="${l}"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${titleText}</title>
<meta name="description" content="${desc}">
<meta name="theme-color" content="#151614">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${(!shareable || !online) && h`<meta name="robots" content="noindex">`}
<link rel="canonical" href="${origin}${prefix}${path}">
<link rel="alternate" hreflang="ru" href="${origin}${prefix}/${slug}">
<link rel="alternate" hreflang="en" href="${origin}${prefix}/en/${slug}">
<meta property="og:type" content="${kind === 'journey' ? 'article' : 'website'}">
<meta property="og:locale" content="${t('ru_RU', 'en_US')}">
<meta property="og:title" content="${titleText}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${origin}${prefix}${path}">
<meta property="og:image" content="${origin}${prefix}${a.path}">
<meta property="og:image:width" content="${a.width}">
<meta property="og:image:height" content="${a.height}">
<meta property="og:image:alt" content="${a.title[l]} · ${a.artist} · ${a.date}">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="${css}"><script type="module" src="${js}"></script>
</head><body class="page-${kind}" id="top" data-prefix="${prefix}" data-ids="${ids}">
${header(x, kind === 'missing' ? '' : slug)}
<main id="main">${body}</main>${footer(x)}
</body></html>`,
    )
  }
  page('', 'home', t('У каждой эпохи своя история', 'Every era has a story'), description, home(x))
  page('explore/', 'explore', t('Каталог путешествий', 'Explore all journeys'), description, catalog(x))
  page('collection/', 'collection', t('Коллекция', 'Your collection'), description, collection(x))
  page('about/', 'about', t('О проекте и источниках', 'About & sources'), description, about(x))
  if (l === 'ru')
    page(
      '404/',
      'missing',
      '404',
      description,
      h`<div class="interior wrap empty"><h1>404</h1><p>Этой страницы нет в архиве. / This page is not in the archive.</p><a class="btn" href="/explore/">Каталог</a> <a class="btn" href="/en/explore/">Explore</a></div>`,
    )
  for (const c of cities) {
    const path = `city/${c.slug}/`
    page(path, 'city', c.name[l], c.summary[l], cityPage(x, c), selectedArt(m, c))
    for (const j of c.journeys)
      page(
        path + yearSlug(j.year) + '/',
        'journey',
        `${c.name[l]}, ${displayYear(j.year, l)}. ${j.title[l]}`,
        j.summary[l],
        journey(x, c, j),
        selectedArt(m, c, j),
      )
  }
  write(
    base + 'cards.json',
    JSON.stringify(
      Object.fromEntries(
        all.map(({ c, j, id }) => {
          const a = selectedArt(m, c, j)
          return [
            id,
            {
              url: prefix + route(l, c.slug, j.year),
              title: j.title[l],
              name: c.name[l],
              year: displayYear(j.year, l),
              img: prefix + (a.thumb || a.path),
              alt: a.title[l],
              stamp: periodMatch(a, j)
                ? ''
                : a.kind === 'plate'
                  ? t('Современная схема', 'Modern locator')
                  : t('Вид: ', 'View: ') + artworkDate(a.date, l),
              country: c.country[l],
            },
          ]
        }),
      ),
    ),
  )
}
write(
  'robots.txt',
  online
    ? `User-agent: *\nAllow: /\nSitemap: ${origin}${prefix}/sitemap.xml\n`
    : 'User-agent: *\nDisallow: /\n',
)
write(
  'sitemap.xml',
  h`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((path) => h`<url><loc>${origin}${prefix}${path}</loc></url>`)}</urlset>`,
)
const size = (dir: string) =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .map((p) => join(dir, p))
    .filter((p) => existsSync(p) && statSync(p).isFile())
const files = size(out)
const report = {
  cities: cities.length,
  journeys: all.length,
  images: gallery.items.length,
  indexedRoutes: pages.length,
  htmlFiles: files.filter((f) => f.endsWith('.html')).length,
  files: files.length,
  bytes: files.reduce((sum, path) => sum + statSync(path).size, 0),
  jsGzip: gzipSync(readFileSync(join(out, js))).length,
  cssGzip: gzipSync(readFileSync(join(out, css))).length,
  homeGzip: gzipSync(readFileSync(join(out, 'index.html'))).length,
  ms: Math.round(performance.now() - start),
  origin,
  indexing: online,
}
console.log(report)
if (!online)
  console.info('Preview only: set SITE_URL to the production HTTPS origin to enable indexing.')
