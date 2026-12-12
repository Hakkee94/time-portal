import { artworkDate, displayYear, key, period, periodMatch, route, selectedArt } from './domain.ts'
import { h, type Html } from './html.ts'
import { icon, mark } from './icons.ts'
import type { Art, City, Journey, Lang, Museum } from './schema.ts'

export type Context = { m: Museum; l: Lang; base: string; t: (ru: string, en: string) => string }
export function context(m: Museum, l: Lang): Context {
  return { m, l, base: route(l), t: (ru, en) => (l === 'ru' ? ru : en) }
}
export function brand({ base, t }: Context) {
  return h`<a class="brand" href="${base}" aria-label="Time Portal · ${t('Главная', 'Home')}">${mark}<span>TIME PORTAL</span></a>`
}

export function header(x: Context, slug: string) {
  const { l, t, base } = x
  const nav = [
    ['explore', t('Каталог', 'Explore')],
    ['collection', t('Коллекция', 'Collection')],
    ['about', t('О проекте', 'About')],
  ]
  return h`<a href="#main" class="skip">${t('К содержанию', 'Skip to content')}</a><header class="masthead">
    ${brand(x)}
    <nav class="major-nav" id="navigation" aria-label="${t('Меню', 'Main')}">
      ${nav.map(([link, title]) => h`<a href="${base}${link}/" ${slug === link + '/' && h`aria-current="page"`}>${title}${link === 'collection' && h`<span hidden data-count></span>`}</a>`)}
    </nav>
    <div class="mast-actions">
      <a class="lang" data-language="${t('en', 'ru')}" lang="${t('en', 'ru')}" hreflang="${t('en', 'ru')}" href="${route(l === 'ru' ? 'en' : 'ru')}${slug}" title="${t('Switch to English', 'На русском')}">${icon('globe')} ${t('EN', 'RU')}</a>
      <button type="button" class="menu-toggle circle" aria-expanded="false" aria-label="${t('Меню', 'Menu')}" aria-controls="navigation">${icon('menu')}${icon('close')}</button>
    </div>
  </header>`
}

export function footer(x: Context) {
  const { t, base } = x
  return h`<footer class="foot"><div class="foot-row">${brand(x)}
  <nav aria-label="${t('Разделы', 'Sections')}"><a href="${base}explore/">${t('Каталог', 'Explore')}</a><a href="${base}collection/">${t('Коллекция', 'Collection')}</a><a href="${base}about/">${t('О проекте и источниках', 'About & sources')}</a></nav>
  <a href="#top">${t('Наверх', 'Back to top')}</a></div></footer>
  <div role="status" class="toast" aria-live="polite" aria-atomic="true"></div>
  <dialog class="viewer" aria-label="${t('Визуальный архив', 'Visual archive')}">
    <div class="viewer-tools">
      <button class="circle" data-prev aria-label="${t('Предыдущее изображение', 'Previous image')}">${icon('prev')}</button>
      <span data-position></span>
      <button class="circle" data-next aria-label="${t('Следующее изображение', 'Next image')}">${icon('next')}</button>
      <button class="circle" data-dismiss aria-label="${t('Закрыть', 'Close')}" autofocus>${icon('close')}</button>
    </div><div class="viewer-image"></div><div class="viewer-caption" aria-live="polite"></div>
  </dialog>
  <dialog class="copy-dialog"><form method="dialog"><label>${t('Скопируй ссылку', 'Copy link')}<input type="url" readonly /></label><button class="btn">${t('Закрыть', 'Close')}</button></form></dialog>`
}

export function random(x: Context, klass = '') {
  return h`<button type="button" class="random ${klass}" data-shuffle>${icon('dice')} ${x.t('Удиви меня', 'Surprise me')}</button>`
}
export function pic(x: Context, a: Art, hero = false, cls = '') {
  return h`<img class="${cls}" alt="${a.title[x.l]}" width="${a.width}" height="${a.height}" data-kind="${a.kind}" ${hero ? h`fetchpriority="high" loading="eager"` : h`loading="lazy" decoding="async"`}
    src="${hero ? a.path : a.thumb || a.path}" ${a.thumb && h`srcset="${a.thumb} 600w, ${a.path} ${Math.max(601, a.width)}w" sizes="${hero ? '(max-aspect-ratio: 1/1) 135vh, 100vw' : '(max-width: 680px) 94vw, (max-width: 1020px) 48vw, 32vw'}"`}>`
}
export function credit(x: Context, a: Art) {
  const { l, t } = x
  const type = {
    plate: t('Современная схема', 'Modern locator map'),
    photo: t('Фотография', 'Photograph'),
    art: t('Иллюстрация', 'Illustration'),
    map: t('Карта', 'Map'),
  }[a.kind]
  const name =
    l === 'ru'
      ? a.artist
          .replace(/^(?:Unknown author|Author unrecorded)$/i, 'Автор неизвестен')
          .replace(/^(?:Unknown photographer|Photographer unrecorded)/i, 'Фотограф неизвестен')
          .replace('Unrecorded Roman maker', 'Неизвестный римский мастер')
          .replace('digital scan by', 'цифровая копия:')
          .replace('(digital reproduction)', '(цифровая репродукция)')
      : a.artist
  const license = l === 'ru' ? a.license.replace('Public domain', 'Общественное достояние') : a.license
  return h`<strong>${a.title[l]}</strong><span>${type} · ${artworkDate(a.date, l)} · ${name}</span>
    <span><a target="_blank" rel="noopener noreferrer" href="${a.url}">${a.source}</a> · ${a.licenseUrl ? h`<a href="${a.licenseUrl}" target="_blank" rel="noopener noreferrer">${license}</a>` : license}</span>${a.attribution && h`<span>${a.attribution}</span>`}`
}

export function actionLinks(x: Context, c: City, j: Journey) {
  const { l, t } = x
  const label = `${c.name[l]} · ${displayYear(j.year, l)}`
  return h`<div class="actions">
    <button type="button" class="circle save" data-key="${key(c, j)}" aria-label="${t('Сохранить', 'Save')} · ${label}" aria-pressed="false" title="${t('Сохранить', 'Save')}">${icon('save')}</button>
    <button type="button" class="circle share" data-url="${route(l, c.slug, j.year)}" data-title="${label}" aria-label="${t('Поделиться', 'Share')} · ${label}" title="${t('Поделиться', 'Share')}">${icon('share')}</button></div>`
}
export function card(x: Context, c: City, j: Journey, subtitle: string | Html = '', collection = false) {
  const { m, l } = x
  const a = selectedArt(m, c, j)
  return h`<article class="poster" data-era="${period(j.year).id}">
    <a href="${route(l, c.slug, j.year)}" class="poster-main">
      <div class="poster-art">${pic(x, a)}${artStamp(x, a, j)}<span class="poster-date">${displayYear(j.year, l)}</span></div>
      <div class="poster-copy"><small class="eyebrow">${subtitle || c.country[l]}</small><h3>${c.name[l]}</h3><p>${j.title[l]}</p></div>
    </a>${collection && actionLinks(x, c, j)}
  </article>`
}
export function timeline(x: Context, c: City, current: Journey, interactive = false) {
  const { l, t } = x
  return h`<nav class="track" aria-label="${t('Шкала времени', 'Timeline')}">
    ${c.journeys.map(
      (
        j,
      ) => h`<a href="${route(l, c.slug, j.year)}" title="${j.title[l]}" data-year="${j.year}" ${interactive && h`data-preview`}
        ${j.year === current.year && h`aria-current="date"`}><i></i>${displayYear(j.year, l)}</a>`,
    )}
  </nav>`
}
export function select(label: string, field: string, options: Html[], iconName?: 'time' | 'map') {
  return h`<label class="switcher">${iconName && icon(iconName)}<span class="switcher-box"><span class="switcher-label">${label}</span><select name="${field}" aria-label="${label}">${options}</select></span>${icon('down')}</label>`
}

export function artStamp(x: Context, a: Art, j: Journey) {
  const { l, t } = x
  if (periodMatch(a, j)) return
  return h`<small class="art-stamp">${a.kind === 'plate' ? t('Современная схема', 'Modern locator') : t('Вид: ', 'View: ') + artworkDate(a.date, l)}</small>`
}
export function artworkHint(x: Context, a: Art, j?: Journey) {
  const { t } = x
  return a.kind === 'plate'
    ? t('Современная схема', 'Modern locator map')
    : j && !periodMatch(a, j)
      ? t('Другой период', 'Another period')
      : t('Из архива', 'From the archive')
}
