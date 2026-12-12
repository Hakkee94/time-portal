import {
  choose,
  displayYear,
  featured,
  period,
  readIds,
  route as domainRoute,
  unique,
} from './domain.ts'
import type { Lang } from './schema.ts'

const qs = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) =>
  root.querySelector<T>(s)!
const many = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(s),
]
const lang = document.documentElement.lang as Lang
const t = (ru: string, en: string) => (lang === 'ru' ? ru : en)
const prefix = document.body.dataset.prefix || ''
const route: typeof domainRoute = (...args) => prefix + domainRoute(...args)
const base = route(lang)
const ids = document.body.dataset.ids?.split(' ') || []
let toastTimer = 0
function notify(text: string) {
  const el = qs('.toast')
  el.textContent = text
  el.classList.add('active')
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => el.classList.remove('active'), 2600)
}

// In private or storage-restricted windows the current page still works.
const memory = new Map<string, string>()
function read(name: string) {
  const k = 'portal:v1:' + name
  if (memory.has(k)) return memory.get(k)!
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
function write(name: string, value: string) {
  const k = 'portal:v1:' + name
  try {
    localStorage.setItem(k, value)
  } catch {
    memory.set(k, value)
    notify(
      t(
        'Хранилище недоступно. Изменения действуют до закрытия страницы.',
        'Storage unavailable. Changes last until you leave this page.',
      ),
    )
  }
}
function list(name: string) {
  return readIds(read(name)).filter((id) => ids.includes(id))
}
function languageAndMenu() {
  // The entire field is a touch target, not just the native text inside it.
  for (const label of many<HTMLLabelElement>('.switcher'))
    label.addEventListener('click', (e) => {
      const input = qs<HTMLSelectElement>('select', label)
      if (e.target !== input && typeof input.showPicker === 'function') {
        try {
          input.focus()
          input.showPicker()
          e.preventDefault()
        } catch {
          /* keep native fallback */
        }
      }
    })
  const link = qs<HTMLAnchorElement>('[data-language]')
  link.addEventListener('click', () => {
    write('language', link.dataset.language!)
    link.search = location.search
    link.hash = location.hash
  })
  if (location.pathname === prefix + '/' && read('language') === 'en')
    location.replace(prefix + '/en/' + location.search + location.hash)
  const menu = qs<HTMLButtonElement>('.menu-toggle')
  const toggle = (active: boolean) => {
    menu.setAttribute('aria-expanded', String(active))
    document.body.classList.toggle('menu-open', active)
  }
  menu.addEventListener('click', () => toggle(menu.getAttribute('aria-expanded') !== 'true'))
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      toggle(false)
      menu.focus()
    }
  })
  document.addEventListener('click', (e) => {
    if (!(e.target as Element)?.closest('.masthead')) toggle(false)
  })
  document.addEventListener('focusin', (e) => {
    if (!(e.target as Element)?.closest('.masthead')) toggle(false)
  })
  const active = qs('.story')?.dataset.id
  if (active) write('recent', JSON.stringify(unique(list('recent'), active, 18)))
  for (const btn of many('[data-shuffle]'))
    btn.onclick = () => {
      const next = choose(ids, list('recent'))
      if (next) location.assign(base + 'city/' + next + '/')
    }
}

type Picker = {
  records: { slug: string; name: string; years: { y: number; art: string }[] }[]
  images: {
    id: string
    src: string
    thumb?: string
    w: number
    title: string
    date: string
    url: string
    by: string
  }[]
}
function home() {
  const landing = qs('.landing')
  if (!landing) return
  const { records, images } = JSON.parse(landing.dataset.index!) as Picker
  const slides = JSON.parse(qs('[data-slides]').dataset.slides!) as [string, number][]
  const form = qs<HTMLFormElement>('#portal')
  const city = qs<HTMLSelectElement>('select[name=city]', form)
  const year = qs<HTMLSelectElement>('select[name=year]', form)
  const source = qs<HTMLAnchorElement>('[data-home-source]')
  let position = 0
  function refresh(y?: number) {
    const record = records.find((c) => c.slug === city.value)!
    const known = featured.find(([slug]) => slug === city.value)
    const entry = record.years.find((e) => e.y === (y || known?.[1])) || record.years[0]
    year.replaceChildren(
      ...record.years.map(({ y }) => new Option(displayYear(y, lang), String(y), false, y === entry.y)),
    )
    const a = images.find((img) => img.id === entry.art)!
    const old = qs<HTMLImageElement>('.hero-img', landing)
    if (old.getAttribute('src') !== a.src) {
      const image = new Image()
      image.className = 'hero-img changing'
      image.alt = a.title
      image.sizes = '(max-aspect-ratio: 1/1) 135vh, 100vw'
      if (a.thumb) image.srcset = `${a.thumb} 600w, ${a.src} ${Math.max(601, a.w)}w`
      image.src = a.src
      old.replaceWith(image)
    }
    source.href = a.url
    source.title = a.by
    qs('span', source).textContent = a.title + ' · ' + a.date
    landing.dataset.era = period(entry.y).id
    form.action = route(lang, city.value, entry.y)
    position = slides.findIndex(([slug, y]) => slug === city.value && y === entry.y)
    many('.slide-progress i').forEach((item, i) => item.classList.toggle('selected', i === position))
  }
  city.onchange = () => refresh()
  year.onchange = () => refresh(Number(year.value))
  for (const b of many('[data-slide]'))
    b.onclick = () => {
      position =
        ((position < 0 ? 0 : position) + Number(b.dataset.slide) + slides.length) % slides.length
      const [slug, y] = slides[position]
      city.value = slug
      refresh(y)
    }
  form.onsubmit = (e) => {
    e.preventDefault()
    location.assign(route(lang, city.value, Number(year.value)))
  }
  const initial = records.find((c) => c.slug === city.value)
  if (initial) refresh(Number(year.value))
}

function catalog() {
  const form = qs<HTMLFormElement>('.filters')
  if (!form) return
  const grid = qs('.city-grid')
  const tiles = many('.city-tile')
  const reset = qs('[data-reset]')
  const fields = many<HTMLInputElement | HTMLSelectElement>('select,input', form)
  const normalize = (s: string) => s.toLocaleLowerCase(lang).replaceAll('ё', 'е').replace(/[\s-]/g, '')
  function update() {
    const query = new URLSearchParams()
    fields.forEach((field) => {
      if (field.value) query.set(field.name, field.value)
    })
    const search = normalize(query.get('q') || '')
    const area = query.get('region'),
      era = query.get('era'),
      order = query.get('order')
    let n = 0,
      total = 0
    const sorted = tiles
      .map((tile) => {
        const group =
          normalize(tile.dataset.terms!).includes(search) && (!area || tile.dataset.region === area)
        const years = many('a[data-year]', tile)
        for (const a of years) a.hidden = !!era && a.dataset.period !== era
        const active = years.filter((a) => !a.hidden).map((a) => Number(a.dataset.year))
        tile.hidden = !group || !active.length
        if (!tile.hidden) {
          n++
          total += active.length
        }
        const point =
          order === 'first' ? Math.min(...active) : order === 'last' ? -Math.max(...active) : 0
        qs('.tile-years', tile).classList.toggle('reverse', order === 'last')
        return { tile, point }
      })
      .sort(
        (a, b) => a.point - b.point || a.tile.dataset.title!.localeCompare(b.tile.dataset.title!, lang),
      )
    grid.replaceChildren(...sorted.map((i) => i.tile))
    qs('[data-results]').textContent =
      `${t('Городов', 'Cities')}: ${n} · ${t('путешествий', 'journeys')}: ${total}`
    qs('[data-empty]').hidden = n > 0
    reset.hidden = !query.size
    const path = location.pathname + (query.size ? '?' + query : '')
    if (location.pathname + location.search !== path) history.replaceState(null, '', path)
  }
  const query = new URLSearchParams(location.search)
  fields.forEach((f) => {
    f.value = query.get(f.name) || ''
    if (f instanceof HTMLSelectElement && f.selectedIndex < 0) f.selectedIndex = 0
  })
  form.oninput = update
  form.onsubmit = (e) => {
    e.preventDefault()
    update()
  }
  reset.onclick = () => {
    form.reset()
    update()
    fields[0].focus()
  }
  update()
}

function eras() {
  const links = many<HTMLAnchorElement>('.track a')
  if (!links.length) return
  function preview(active: HTMLAnchorElement, update = true) {
    for (const a of links) {
      if (a === active) a.setAttribute('aria-current', 'date')
      else a.removeAttribute('aria-current')
    }
    for (const p of many('[data-panel]')) p.hidden = p.dataset.panel !== active.dataset.year
    if (update) history.replaceState(null, '', location.pathname + '?year=' + active.dataset.year)
  }
  for (const [i, a] of links.entries()) {
    a.onkeydown = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: links.length - 1 }[e.key]
      if (next !== undefined) {
        e.preventDefault()
        const target = links[(next + links.length) % links.length]
        target.focus()
        if (a.hasAttribute('data-preview')) preview(target)
      }
    }
    if (a.hasAttribute('data-preview')) {
      a.onclick = (e) => {
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
          e.preventDefault()
          preview(a)
        }
      }
      if (new URLSearchParams(location.search).get('year') === a.dataset.year) preview(a, false)
    }
  }
}

function archive() {
  const dialog = qs<HTMLDialogElement>('.viewer')
  const items = many('figure[data-item]')
  for (const link of many<HTMLAnchorElement>('.cite'))
    link.onclick = () => {
      qs<HTMLDetailsElement>('.sources').open = true
    }
  const sources = qs<HTMLDetailsElement>('.sources')
  if (sources && location.hash.startsWith('#source-')) sources.open = true
  if (!items.length) return
  let active = 0
  function view(i: number) {
    active = (i + items.length) % items.length
    const item = items[active]
    const image = new Image()
    image.alt = qs<HTMLImageElement>('img', item).alt
    image.src = item.dataset.full!
    qs('.viewer-image').replaceChildren(image)
    qs('.viewer-caption').replaceChildren(
      ...Array.from(qs('figcaption', item).childNodes).map((e) => e.cloneNode(true)),
    )
    qs('[data-position]').textContent = `${active + 1} / ${items.length}`
    if (!dialog.open) dialog.showModal()
  }
  for (const button of many('[data-view]'))
    button.onclick = () => view(items.findIndex((a) => a.dataset.item === button.dataset.view))
  qs('[data-dismiss]').onclick = () => dialog.close()
  qs('[data-next]').onclick = () => view(active + 1)
  qs('[data-prev]').onclick = () => view(active - 1)
  if (items.length === 1) for (const b of many('[data-prev],[data-next]')) b.hidden = true
  dialog.onkeydown = (e) => {
    if (e.key === 'ArrowRight') view(active + 1)
    if (e.key === 'ArrowLeft') view(active - 1)
  }
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
  }
  const slider = qs<HTMLInputElement>('.compare-stage input')
  if (slider) {
    const split = !!slider.closest('.split')
    const apply = () => {
      // Native range uses a 44px hit target. Keep the visible handle and the revealed edge together.
      const x = (Number(slider.value) - Number(slider.min)) / (Number(slider.max) - Number(slider.min))
      const w = slider.clientWidth
      const left = w ? 22 + x * (w - 44) : 0
      slider.parentElement!.style.setProperty('--divider', split ? slider.value + '%' : left + 'px')
      slider.setAttribute('aria-valuetext', slider.value + '%')
    }
    slider.oninput = apply
    new ResizeObserver(apply).observe(slider)
    apply()
  }
}

type CardData = {
  url: string
  title: string
  name: string
  year: string
  img: string
  alt: string
  stamp: string
  country: string
}
let meta: Record<string, CardData> = {}
function postcard(id: string) {
  const d = meta[id]
  const article = qs<HTMLTemplateElement>('#postcard').content.firstElementChild!.cloneNode(
    true,
  ) as HTMLElement
  const img = qs<HTMLImageElement>('img', article)
  img.removeAttribute('srcset')
  img.removeAttribute('sizes')
  img.src = d.img
  img.alt = d.alt
  qs<HTMLAnchorElement>('.poster-main', article).href = d.url
  qs('.poster-date', article).textContent = d.year
  qs('.art-stamp', article)?.remove()
  if (d.stamp) {
    const stamp = document.createElement('small')
    stamp.className = 'art-stamp'
    stamp.textContent = d.stamp
    qs('.poster-art', article).append(stamp)
  }
  qs('.eyebrow', article).textContent = d.country
  qs('h3', article).textContent = d.name
  qs('p', article).textContent = d.title
  const save = qs('.save', article),
    share = qs('.share', article)
  save.dataset.key = id
  share.dataset.url = d.url
  share.dataset.title = d.name + ' · ' + d.year
  share.setAttribute('aria-label', t('Поделиться', 'Share') + ' · ' + share.dataset.title)
  save.setAttribute('aria-label', t('Сохранить', 'Save') + ' · ' + share.dataset.title)
  return article
}
function sync() {
  const saved = list('saved')
  const count = qs('[data-count]')
  count.hidden = !saved.length
  count.textContent = String(saved.length)
  const grid = qs('[data-bookmarks]')
  if (grid && Object.keys(meta).length) {
    const recent = list('recent')
      .filter((i) => meta[i])
      .slice(0, 9)
    grid.replaceChildren(...saved.filter((i) => meta[i]).map(postcard))
    qs('[data-empty]').hidden = grid.childElementCount > 0
    qs('.recent').hidden = !recent.length
    qs('[data-recent]').replaceChildren(...recent.map(postcard))
  }
  for (const btn of many('.save')) {
    const active = saved.includes(btn.dataset.key!)
    btn.setAttribute('aria-pressed', String(active))
    btn.title = active ? t('Удалить из коллекции', 'Remove from collection') : t('Сохранить', 'Save')
  }
}
async function share(el: HTMLElement) {
  const url = new URL(el.dataset.url!, location.origin).href
  if (navigator.share) {
    try {
      await navigator.share({ title: el.dataset.title, url })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    notify(t('Ссылка скопирована', 'Link copied'))
  } catch {
    const dialog = qs<HTMLDialogElement>('.copy-dialog')
    const field = qs<HTMLInputElement>('input', dialog)
    field.value = url
    dialog.showModal()
    field.select()
  }
}
async function collection() {
  document.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('.save,.share')
    if (!el) return
    if (el.matches('.share')) {
      void share(el)
      return
    }
    const id = el.dataset.key!
    const saved = list('saved'),
      was = saved.includes(id)
    const oldGrid = el.closest<HTMLElement>('.posters')
    const previous = oldGrid ? many('.save', oldGrid).indexOf(el) : -1
    notify(
      was
        ? t('Убрано из коллекции', 'Removed from collection')
        : t('Добавлено в коллекцию', 'Saved to collection'),
    )
    write('saved', JSON.stringify(was ? saved.filter((i) => i !== id) : unique(saved, id)))
    sync()
    if (oldGrid) {
      const updated = many('.save', oldGrid)
      const target = updated[previous] || updated.at(-1) || qs('.empty .btn')
      target?.focus({ preventScroll: true })
    }
  })
  window.addEventListener('pageshow', sync)
  window.addEventListener('storage', sync)
  sync()
  if (!qs('.collection')) return
  try {
    const response = await fetch(base + 'cards.json')
    if (!response.ok) throw new Error()
    meta = await response.json()
    sync()
  } catch {
    qs('.empty h2').textContent = t('Коллекция не загрузилась', 'Collection unavailable')
    qs('.empty p').textContent = t(
      'Проверь соединение и обнови страницу. Открытки не удалены.',
      'Check your connection and reload. Your saved postcards are intact.',
    )
  }
}

languageAndMenu()
home()
catalog()
eras()
archive()
void collection()
