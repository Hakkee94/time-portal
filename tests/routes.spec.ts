import { test, expect } from './fixture.ts'
import { load } from '../src/catalog.ts'
import { route } from '../src/domain.ts'

const { cities } = load()
for (const l of ['ru', 'en'] as const) {
  test(`${l} · static utility routes`, async ({ page }) => {
    for (const path of ['', 'explore/', 'collection/', 'about/']) {
      const r = await page.goto(route(l) + path)
      expect(r?.ok()).toBeTruthy()
      expect(await page.locator('h1').count()).toBe(1)
      expect(await page.locator('html').getAttribute('lang')).toBe(l)
    }
  })
  for (const c of cities)
    test(`${l} · ${c.slug} · city and ${c.journeys.length} journeys`, async ({ page }) => {
      await page.setViewportSize(l === 'ru' ? { width: 393, height: 852 } : { width: 1440, height: 900 })
      const city = await page.goto(route(l, c.slug))
      expect(city?.ok()).toBeTruthy()
      await expect(page.locator('h1')).toHaveText(c.name[l])
      expect(await page.locator('.track a').count()).toBe(c.journeys.length)
      for (const j of c.journeys) {
        const path = route(l, c.slug, j.year)
        const response = await page.goto(path)
        expect(response?.ok(), path).toBeTruthy()
        expect(await page.title()).toContain(j.title[l])
        const state = await page.evaluate(async () => {
          const hero = document.querySelector<HTMLImageElement>('.hero-img')!
          await hero.decode()
          await document.fonts.ready
          return {
            lang: document.documentElement.lang,
            hero: hero.naturalWidth,
            selected: document.querySelector('.track [aria-current]')?.getAttribute('href'),
            label: document.querySelector('.daily .kicker')?.textContent?.trim(),
            overrun: document.documentElement.scrollWidth - window.innerWidth,
            facts: document.querySelectorAll('.context .cite').length,
            canonical: document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href,
            markers: [...document.querySelectorAll<HTMLAnchorElement>('.cite')].every(
              (a) => !!document.querySelector(a.hash),
            ),
            description: document.querySelector<HTMLMetaElement>('meta[name=description]')?.content,
            og: document.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.content,
          }
        })
        expect.soft(state.overrun, path).toBe(0)
        expect(state.lang).toBe(l)
        expect(state.selected).toBe(path)
        expect(state.canonical).toMatch(new RegExp(path + '$'))
        expect(state.description).toBe(j.summary[l])
        expect(state.og).toContain('/art/')
        expect(state.markers).toBe(true)
        expect(state.facts).toBe(j.facts.length)
        expect(state.label).toContain(l === 'ru' ? 'реконструкция' : 'imagined')
        expect(state.hero).toBeGreaterThan(0)
      }
    })
}
