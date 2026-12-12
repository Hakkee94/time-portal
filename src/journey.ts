import {
  artworkDate,
  displayYear,
  index,
  key,
  period,
  periodMatch,
  route,
  selectedArt,
  sources,
} from './domain.ts'
import { h } from './html.ts'
import { icon } from './icons.ts'
import { heroCredits } from './pages.ts'
import { actionLinks, artworkHint, card, credit, pic, random, timeline, type Context } from './ui.ts'
import type { Art, City, Journey, Source } from './schema.ts'

function comparison(x: Context, c: City, j: Journey) {
  const { t, m, l } = x
  const pair = m.gallery.comparisons.find((p) => p.city === c.slug && p.year === j.year)
  if (!pair) return
  const before = m.gallery.items.find((a) => a.id === pair.before)!
  const after = m.gallery.items.find((a) => a.id === pair.after)!
  const help = pair.aligned
    ? t(
        'Передвинь разделитель, чтобы перейти от прошлого к современному виду.',
        'Move the divider from the earlier view to the modern one.',
      )
    : t(
        'Ракурсы разные. Подвинь разделитель, чтобы рассмотреть один из снимков крупнее.',
        'The viewpoints differ. Slide the divider to give either image more space.',
      )
  return h`<section class="comparison">
    <div><h2>${t('Тогда и сейчас', 'Then & now')}</h2><p id="compare-hint">${help}</p></div>
    <div class="compare-stage ${pair.aligned ? 'overlay' : 'split'}">
      ${[before, after].map((a) => h`<div class="compare-frame">${pic(x, a)}<span>${a.date.match(/\d{4}/)?.[0] || a.date}</span></div>`)}
      <div class="divider">${icon('divider')}</div>
      <input type="range" aria-label="${t('Положение разделителя', 'Image divider')}" aria-describedby="compare-hint" min="${pair.aligned ? 0 : 15}" max="${pair.aligned ? 100 : 85}" value="50">
    </div>
    <div class="comparison-notes">${[before, after].map((a) => h`<button data-view="${a.id}">${a.title[l]} · ${artworkDate(a.date, l)} ${icon('open')}</button>`)}</div>
  </section>`
}

function gallery(x: Context, items: Art[], primary: Art, j: Journey) {
  const { t, l } = x
  return h`<section class="gallery">
    <div class="section-head"><h2>${t('Визуальный архив', 'Visual archive')}</h2></div>
    <div class="gallery-grid ${items.length === 1 ? 'single' : ''}">
      ${items.map(
        (a) => h`<figure data-item="${a.id}" data-full="${a.path}">
        <button data-view="${a.id}" aria-label="${t('Открыть', 'Enlarge')}: ${a.title[l]}">
          ${pic(x, a)}<span>${icon('open')}</span>
        </button>
        <figcaption><small class="eyebrow">${a.id === primary.id ? t('На обложке', 'Cover') : artworkHint(x, a, j)}</small>${credit(x, a)}</figcaption>
      </figure>`,
      )}
    </div>
  </section>`
}

function keepGoing(x: Context, c: City, j: Journey) {
  const { m, t } = x
  const at = c.journeys.indexOf(j)
  const prev = c.journeys[at - 1],
    next = c.journeys[at + 1]
  const other = index(m.cities)
    .filter((e) => e.c !== c)
    .sort((a, b) => Math.abs(a.j.year - j.year) - Math.abs(b.j.year - j.year))[0]
  return h`<section class="wrap section keep-going">
    <div class="section-head"><h2>${t('Куда дальше?', 'Where next?')}</h2>${random(x, 'bordered')}</div>
    <div class="posters">
      ${prev && card(x, c, prev, t('Раньше', 'Earlier'))}
      ${next && card(x, c, next, t('Позже', 'Later'))}
      ${other && card(x, other.c, other.j, t('Другой город', 'Another city'))}
    </div>
  </section>`
}

export function journey(x: Context, c: City, j: Journey) {
  const { l, t, m } = x
  const a = selectedArt(m, c, j)
  const matched = periodMatch(a, j)
  const archives = m.gallery.items.filter((i) => i.city === c.slug)
  const plates = archives
    .slice()
    .sort((a, b) => Number(b.years.includes(j.year)) - Number(a.years.includes(j.year)))
  const second = plates.find((b) => a.id !== b.id)
  const refs = sources(j)
  function cite(s: Source) {
    const n = refs.findIndex((r) => r.url === s.url) + 1
    return h`<a class="cite" href="#source-${n}" aria-label="${t('Источник', 'Source')} ${n}" title="${s.label}">[${n}]</a>`
  }
  const scopes = { city: t('Город', 'City'), country: t('Страна', 'Country'), world: t('Мир', 'World') }
  const name = c.name[l],
    display = displayYear(j.year, l)
  return h`<article class="story" data-id="${key(c, j)}" data-era="${period(j.year).id}">
    <header class="cover ${!matched ? 'companion' : ''}">
      <div class="scene">${pic(x, a, true, 'hero-img')}</div>
      <div class="cover-main wrap">
        <h1><a class="cover-city" href="${route(l, c.slug)}">${name}</a><span class="cover-date">${Math.abs(j.year)}${j.year < 500 && h`<small> ${display.split(' ').slice(1).join(' ')}</small>`}</span></h1>
        ${j.historicalName && j.historicalName[l] !== name && h`<p class="formerly">${t('В ту эпоху', 'At the time')}: ${j.historicalName[l]}</p>`}
        <p class="cover-title">${j.title[l]}</p>
      </div>
      <div class="cover-bottom wrap">
        ${a.kind === 'plate' ? h`<a class="archive-note" href="${x.base}about/">${icon('globe')}${t('Современная схема · Natural Earth', 'Modern locator map · Natural Earth')}</a>` : heroCredits(x, a, matched ? t('На обложке', 'Cover') : t('Изображение другой эпохи', 'Image from another era'))}
        ${actionLinks(x, c, j)}
      </div>
      <div class="track-bar">${timeline(x, c, j)}</div>
    </header>
    <div class="paper"><div class="wrap text-wrap">
      <section class="introduction">
        <p class="kicker">${icon('map')} ${j.place[l]}</p>
        <p class="lead">${j.summary[l]}</p>
      </section>
      <section class="context ${!second ? 'text-only' : ''}">
        ${
          second &&
          h`<figure><button data-view="${second.id}" aria-label="${t('Открыть', 'Enlarge')}: ${second.title[l]}">${pic(x, second)}${icon('open')}</button>
          <figcaption>${second.title[l]} · ${artworkDate(second.date, l)}${!periodMatch(second, j) && h` · ${t('Другой период', 'Another period')}`}</figcaption></figure>`
        }
        <div><h2>${t('Мир вокруг', 'Around the city')}</h2>${j.facts.map((f) => h`<p>${f.text[l]} ${cite(f)}</p>`)}</div>
      </section>
      <section class="daily">
        <div><p class="kicker">${icon('spark')} ${t('Художественная реконструкция', 'An imagined scene')}</p>
          <h2>${t('Один день в прошлом', 'A day in the past')}</h2></div>
        <p>${j.daily[l]}</p>
      </section>
      ${
        j.prices?.length || j.events?.length
          ? h`<div class="almanac">
        ${
          j.prices?.length
            ? h`<section><h2>${t('Сколько это стоило', 'What things cost')}</h2><dl class="ledger">
          ${j.prices.map((p) => h`<div><dt>${p.item[l]} ${cite(p)}</dt><dd>${p.amount[l]}</dd></div>`)}
        </dl></section>`
            : null
        }
        ${
          j.events?.length
            ? h`<section><h2>${t('События года', 'That year')}</h2><div class="chronicle">
          ${j.events.map((e, i) => h`<details ${(!i || (j.events?.length || 0) <= 3) && h`open`}><summary><span>${scopes[e.scope]} · ${e.text[l].match(/^(?:\d{1,2} (?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря|[A-Za-z]+)|(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2})(?=\s|[.:,])/i)?.[0] || display}</span>${icon('plus')}</summary><p>${e.text[l]} ${cite(e)}</p></details>`)}
        </div></section>`
            : null
        }
      </div>`
          : null
      }
      ${comparison(x, c, j)}
      ${plates.length ? gallery(x, plates, a, j) : h`<section class="no-art"><h2>${t('Вместо фотографии', 'In place of a photograph')}</h2><p>${t('Для этого города пока нет изображения с проверенными правами. На обложке показана современная схема, а исторические сведения можно сверить с источниками ниже.', 'No image with confirmed usage rights is available here yet. The cover is a modern locator map. Follow the references below to verify the historical details.')}</p></section>`}
      <details class="sources"><summary>${t('Источники и примечания', 'Sources & notes')} · ${refs.length} ${icon('plus')}</summary>
        <p>${t('Даты изображений указаны отдельно. «Один день» основан на материалах эпохи, но описывает вымышленную сцену.', 'Image dates appear in the captions. “A day in the past” is a fictional scene informed by period sources.')}</p>
        <ol>${refs.map((s, i) => h`<li id="source-${i + 1}" tabindex="-1"><a target="_blank" rel="noopener noreferrer" href="${s.url}">${s.label}</a><small>${new URL(s.url).host}</small></li>`)}</ol>
      </details>
    </div></div>
    ${keepGoing(x, c, j)}
  </article>`
}
