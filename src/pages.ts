import {
  artworkDate,
  continents,
  displayYear,
  featured,
  index,
  period,
  periods,
  plate,
  region,
  route,
  selectedArt,
} from './domain.ts'
import { h } from './html.ts'
import { icon } from './icons.ts'
import { artStamp, card, credit, pic, random, select, timeline, type Context } from './ui.ts'
import type { Art, City, Journey } from './schema.ts'

export function highlights(x: Context) {
  const all = index(x.m.cities)
  const picks = featured.flatMap(([slug, year]) =>
    all.filter(({ c, j }) => c.slug === slug && j.year === year),
  )
  return picks.length ? picks : all.slice(0, 6)
}
export function home(x: Context) {
  const { t, l, base, m } = x
  const picks = highlights(x)
  const { c: city, j: journey } = picks[0]
  const leadArt = (c: City, j: Journey) =>
    (c.slug === 'paris' &&
      j.year === 1889 &&
      m.gallery.items.find((a) => a.id === 'paris-1889-promenade')) ||
    selectedArt(m, c, j)
  const art = leadArt(city, journey)
  const byName = [...m.cities].sort((a, b) => a.name[l].localeCompare(b.name[l], l))
  const options = byName.map(
    (c) => h`<option value="${c.slug}" ${c.slug === city.slug && h`selected`}>${c.name[l]}</option>`,
  )
  const years = city.journeys.map(
    (j) =>
      h`<option value="${j.year}" ${journey.year === j.year && h`selected`}>${displayYear(j.year, l)}</option>`,
  )
  // The home picker needs only routes and hero metadata. Stories stay on their own HTML pages.
  const records = byName.map((c) => ({
    slug: c.slug,
    name: c.name[l],
    years: c.journeys.map((j) => {
      const a = leadArt(c, j)
      return { y: j.year, art: a.id }
    }),
  }))
  const used = new Set(records.flatMap((c) => c.years.map((j) => j.art)))
  const images = [...m.gallery.items, ...m.cities.map(plate)]
    .filter((a) => used.has(a.id))
    .map((a) => ({
      id: a.id,
      src: a.path,
      thumb: a.thumb,
      w: a.width,
      title: a.title[l],
      date: artworkDate(a.date, l),
      url: a.url,
      by: `${a.artist} · ${a.license}`,
    }))
  return h`<section class="landing" data-index="${JSON.stringify({ records, images })}" data-era="${period(journey.year).id}">
    <div class="scene">${pic(x, art, true, 'hero-img')}</div>
    <div class="landing-main">
      <div class="orbital" aria-hidden="true"><svg viewBox="0 0 500 500" fill="none" stroke="currentColor">
        <circle cx="250" cy="250" r="245" stroke-opacity=".42" stroke-width=".5"/>
        <circle cx="250" cy="250" r="238" stroke-opacity=".72" stroke-width="3" stroke-dasharray=".48 7"/>
        <path fill="currentColor" stroke="none" d="M250 0 252 4 256 5 252 6 250 10 248 6 244 5 248 4Z"/>
      </svg></div>
      <h1 lang="en">TIME PORTAL</h1>
      <p class="tagline">${t('У каждой эпохи своя история', 'Every era has a story')}</p>
      <form id="portal" class="portal" action="${route(l, city.slug, journey.year)}">
        ${select(t('Город', 'City'), 'city', options, 'map')}
        ${select(t('Год', 'Year'), 'year', years, 'time')}
        <button class="btn" type="submit">${icon('spark')}${t('Открыть портал', 'Open the portal')}</button>
      </form>
      ${random(x)}
    </div>
    <div class="hero-bottom">
      <a class="archive-note" data-home-source href="${art.url}" target="_blank" rel="noopener noreferrer" title="${art.artist} · ${art.license}">${icon('photo')}<span>${art.title[l]} · ${artworkDate(art.date, l)}</span></a>
      <a class="scroll" href="#featured" aria-label="${t('Подборка путешествий', 'Featured journeys')}">${icon('down')}</a>
      <div class="slide-controls" data-slides="${JSON.stringify(picks.map(({ c, j }) => [c.slug, j.year]))}">
        <button class="circle" data-slide="-1" aria-label="${t('Предыдущее путешествие', 'Previous journey')}">${icon('prev')}</button>
        <span class="slide-progress" aria-hidden="true">${picks.map((_, i) => h`<i class="${i === 0 ? 'selected' : ''}"></i>`)}</span>
        <button class="circle" data-slide="1" aria-label="${t('Следующее путешествие', 'Next journey')}">${icon('next')}</button>
      </div>
    </div>
  </section>
  <section class="section wrap featured" id="featured">
    <div class="section-head"><div><p class="kicker">${t('Выбор редакции', 'Editor’s selection')}</p>
      <h2>${t('С чего начать', 'Where to start')}</h2></div>
      <a class="link" href="${base}explore/">${t('Весь каталог', 'Explore all')}</a>
    </div><div class="posters">${picks.map(({ c, j }) => card(x, c, j))}</div>
    <nav class="epoch-nav" aria-label="${t('Периоды', 'Periods')}"><span class="kicker">${t('По времени', 'Browse by era')}</span>${periods.filter((p) => index(m.cities).some(({ j }) => p.id === period(j.year).id)).map((p) => h`<a href="${base}explore/?era=${p.id}">${p[l]}</a>`)}</nav>
  </section>`
}

export function catalog(x: Context) {
  const { m, t, l } = x
  const cities = [...m.cities].sort((a, b) => a.name[l].localeCompare(b.name[l], l))
  return h`<section class="wrap interior catalog">
    <div class="section-head"><div><p class="kicker">${t('Каталог путешествий', 'All journeys')}</p>
      <h1>${t('Города и эпохи', 'Cities & eras')}</h1></div>${random(x, 'bordered')}</div>
    <form class="filters" role="search">
      <label class="city-search">${icon('search')}<input type="search" name="q" aria-label="${t('Поиск города', 'City search')}" placeholder="${t('Найти город', 'Find a city')}" autocomplete="off"></label>
      ${select(t('Континент', 'Continent'), 'region', [
        h`<option value="">${t('Все континенты', 'All continents')}</option>`,
        ...Object.entries(continents)
          .filter(([id]) => cities.some((c) => region(c) === id))
          .map(([id, n]) => h`<option value="${id}">${n[l]}</option>`),
      ])}
      ${select(t('Период', 'Era'), 'era', [h`<option value="">${t('Все периоды', 'All eras')}</option>`, ...periods.map((p) => h`<option value="${p.id}">${p[l]}</option>`)])}
      ${select(t('Порядок', 'Sort by'), 'order', [h`<option value="">${t('По названию', 'City name')}</option>`, h`<option value="first">${t('Сначала ранние', 'Earliest first')}</option>`, h`<option value="last">${t('Сначала поздние', 'Latest first')}</option>`])}
    </form>
    <div class="result-row"><span aria-live="polite" data-results>${t('Городов', 'Cities')}: ${cities.length} · ${t('путешествий', 'journeys')}: ${index(cities).length}</span><button class="link" type="reset" data-reset hidden>${t('Сбросить', 'Reset')}</button></div>
    <div class="empty" data-empty hidden><h2>${t('Город не найден', 'No cities found')}</h2><p>${t('Попробуй другой период или измени поиск.', 'Try another period or change the search term.')}</p></div>
    <div class="city-grid">${cities.map(
      (
        c,
      ) => h`<article class="city-tile" data-region="${region(c)}" data-title="${c.name[l]}" data-terms="${[c.name.ru, c.name.en, c.country[l], ...c.journeys.map((j) => j.historicalName?.[l])].join(' ')}">
      <a class="tile-main" href="${route(l, c.slug)}">${pic(x, selectedArt(m, c))}<div><span class="eyebrow">${c.country[l]}</span><h2>${c.name[l]}</h2></div></a>
      <div class="tile-years">${c.journeys.map((j) => h`<a data-year="${j.year}" data-period="${period(j.year).id}" title="${j.title[l]}" href="${route(l, c.slug, j.year)}">${displayYear(j.year, l)}</a>`)}</div>
    </article>`,
    )}</div>
  </section>`
}

export function cityPage(x: Context, c: City) {
  const { t, l, m, base } = x
  const active = highlights(x).find((v) => v.c === c)?.j || c.journeys[0]
  function cityPanel(j: Journey) {
    const a = selectedArt(m, c, j)
    return h`<article class="city-panel" data-panel="${j.year}" ${j !== active && h`hidden`}>
      <a href="${route(l, c.slug, j.year)}" class="panel-art">${pic(x, a, j === active)}${artStamp(x, a, j)}
        <span class="panel-year">${displayYear(j.year, l)}</span></a>
      <div><p class="kicker">${j.historicalName?.[l] || c.name[l]} · ${displayYear(j.year, l)}</p><h2>${j.title[l]}</h2>
        <p>${j.summary[l]}</p><a class="btn" href="${route(l, c.slug, j.year)}">${icon('spark')}${t('Открыть портал', 'Open the portal')}</a>
      </div>
    </article>`
  }
  return h`<section class="wrap interior city">
    <div class="city-heading"><div><a class="kicker" href="${base}explore/">${t('Города', 'Cities')}</a>
    <span class="kicker"> / ${c.country[l]}</span><h1>${c.name[l]}</h1></div><p>${c.summary[l]}</p></div>
    ${timeline(x, c, active, true)}
    <div class="panels" aria-live="polite">${c.journeys.map(cityPanel)}</div>
    <div class="city-roll">${c.journeys.map((j) => h`<a href="${route(l, c.slug, j.year)}">${pic(x, selectedArt(m, c, j))}<span>${displayYear(j.year, l)}</span></a>`)}</div>
  </section>`
}

export function collection(x: Context) {
  const { t, base, m } = x
  const count = index(m.cities).length
  const seed = index(m.cities)[0]
  return h`<section class="wrap interior collection"><p class="kicker">${t('Мои путешествия', 'My journeys')}</p>
    <h1>${t('Коллекция', 'Collection')}</h1><p class="subtle">${t('Сохранённые открытки и история хранятся только в этом браузере.', 'Your postcards and history are stored in this browser only.')}</p>
    <template id="postcard">${card(x, seed.c, seed.j, '', true)}</template>
    <div class="posters" data-bookmarks></div>
    <div class="empty" data-empty>${icon('save')}<h2>${t('Здесь будут твои открытки', 'Your postcards will appear here')}</h2>
      <p>${t('Нажми на закладку в путешествии, чтобы вернуться к нему.', 'Tap the bookmark during a journey to keep it here.')}</p>
      <a class="btn" href="${base}explore/">${t('Выбрать из каталога', 'Browse the collection')} · ${count}</a></div>
    <section class="recent" hidden><h2>${t('Недавно открытые', 'Recently visited')}</h2><div class="posters" data-recent></div></section>
  </section>`
}

export function about(x: Context) {
  const { t, l, base, m } = x
  const items = m.gallery.items
  const collection = index(m.cities)
  const references = new Set(
    collection.flatMap(({ j }) =>
      [...j.sources, ...j.facts, ...(j.events || []), ...(j.prices || [])].map((s) => s.url),
    ),
  )
  function paragraph(heading: string, description: string) {
    return h`<section><h2>${heading}</h2><p>${description}</p></section>`
  }
  return h`<div class="wrap interior about">
    <p class="kicker">${t('О проекте', 'About')}</p>
    <h1>${t('За кулисами', 'Behind the scenes')}</h1>
    <p class="lead">${t('Каким был знакомый город до того, как в нём появились привычные улицы? Начни с одной даты и двигайся по шкале времени.', 'What did a familiar city look like before the streets you know existed? Start with one date and follow the timeline.')}</p>
    <dl class="totals">${[
      [m.cities.length, t('Города', 'Cities')],
      [collection.length, t('Путешествия', 'Journeys')],
      [items.length, t('Изображения', 'Images')],
      [references.size, t('Ссылки', 'References')],
    ].map(([n, label]) => h`<div><dt>${label}</dt><dd>${n}</dd></div>`)}</dl>
    ${paragraph(t('Факт или реконструкция?', 'Fact or reconstruction?'), t('Цифры в квадратных скобках ведут к источникам. В разделе «Один день» мы воображаем сцену на основе описаний эпохи. Это не цитата и не воспоминание очевидца. Когда для цен нет надёжных данных, мы их не показываем.', 'Numbers in brackets lead to references. “A day in the past” imagines a scene based on period descriptions. It is not a quote or eyewitness testimony. We do not include prices without reliable evidence.'))}
    ${paragraph(t('Почему дата изображения может отличаться', 'Why an image date might differ'), t('Изображения показывают тот же город, но не обязательно выбранный год. Дата или период всегда указаны в архиве. Некоторые сопоставления показывают одну точку с разных ракурсов. Современные названия стран в каталоге помогают ориентироваться и не описывают прежние границы.', 'A photograph or artwork shows the same city, not necessarily the selected year. Its date or period is listed in the archive. Some comparisons show a place from different angles. Country names in the catalog describe present-day geography, not historical borders.'))}
    ${paragraph(t('Роль искусственного интеллекта', 'How AI is used'), t('При подготовке текстов использовались инструменты ИИ. На сайте нет генерации ответов: каждая история собрана заранее. Формат и ссылки можно проверить автоматически, но это не доказывает точность всех утверждений. Для самостоятельной проверки открой источники в конце истории.', 'AI tools assisted with writing and translation. Stories are assembled before publication, not generated as you read. Automatic checks for format and links cannot establish the accuracy of every claim. To investigate further, open the references at the end of a story.'))}
    <section><h2>${t('Архив и права', 'Archive and rights')}</h2><p>${t('Изображения адаптированы для веба: изменены размер и формат; на обложках возможны кадрирование, затемнение и тонировка. В полноэкранном режиме изображение видно целиком.', 'Images are resized and converted for the web. Covers may be cropped, shaded or tinted. Open the full-screen viewer for an uncropped image.')}</p>
      <p>${t('Современные схемы созданы проектом по координатам городов и открытым данным о береговых линиях. Они не изображают исторические границы.', 'Modern locator maps use city coordinates and public-domain coastline data. They do not depict historical borders.')} <a class="link" href="https://www.naturalearthdata.com/about/terms-of-use/">Natural Earth</a></p>
      ${m.cities
        .filter((c) => items.some((a) => a.city === c.slug))
        .sort((a, b) => a.name[l].localeCompare(b.name[l], l))
        .map(
          (c) => h`<details><summary>${c.name[l]} ${icon('plus')}</summary>
        <div class="credits">${items.filter((a) => a.city === c.slug).map((a) => h`<div>${credit(x, a)}</div>`)}</div></details>`,
        )}
    </section><p><a class="link" href="/credits.txt">${t('Лицензии и атрибуция', 'Licenses and attribution')}</a></p><a class="btn" href="${base}explore/">${t('Вернуться в каталог', 'Back to explore')}</a>
  </div>`
}
export function heroCredits(x: Context, a: Art, context: string) {
  return h`<button class="archive-note" data-view="${a.id}" title="${x.t('Показать изображение', 'View image')}: ${a.title[x.l]}">${icon('photo')}<span>${context} · ${artworkDate(a.date, x.l)}</span></button>`
}
