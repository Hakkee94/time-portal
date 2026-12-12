import { h } from './html.ts'

const icons = {
  down: 'M6 9l6 6 6-6',
  prev: 'M15 6l-6 6 6 6',
  next: 'M9 6l6 6-6 6',
  open: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-2.25 5.75L22 22',
  save: 'M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-4-7 4Z',
  share:
    'M9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm12-7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm0 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM8.6 10.5l6.8-4m-6.8 7 6.8 4',
  map: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  time: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 3',
  dice: 'M9.8 2.4a3 3 0 0 1 4.4 0l7.4 7.4a3 3 0 0 1 0 4.4l-7.4 7.4a3 3 0 0 1-4.4 0l-7.4-7.4a3 3 0 0 1 0-4.4ZM12 6v.5m0 5.2v.6m0 5.2v.5M6 12h.5m11 0h.5',
  plus: 'M12 4v16M4 12h16',
  close: 'M5 5l14 14M19 5 5 19',
  menu: 'M3 7h18M3 16h18',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v5M12 7.5V8',
  divider: 'M5 7l-4 5 4 5m14-10 4 5-4 5M12 3v18',
  photo:
    'M3 6h5l2-3h4l2 3h5a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Zm13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  spark: 'M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Z',
  collection: 'M5 4h14v17l-7-4-7 4Z',
  compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM17 7l-3 7-7 3 3-7Z',
}
export function icon(name: keyof typeof icons) {
  return h`<svg class="icon i-${name}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`
}
export const mark = h`<svg viewBox="0 0 46 46" fill="none" stroke="currentColor" stroke-width="1.4" class="mark" aria-hidden="true">
  <circle cx="23" cy="23" r="20"/><ellipse cx="23" cy="23" rx="13.3" ry="20"/><ellipse cx="23" cy="23" rx="6" ry="20"/><path fill="currentColor" stroke="none" d="M23 11 25 21 35 23 25 25 23 35 21 25 11 23 21 21Z"/>
</svg>`
