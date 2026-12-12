import { test, expect } from './fixture.ts'
import { statSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

test('first viewport resource budget and image decoding', async ({ page }) => {
  const measures = []
  for (const [width, height] of [
    [393, 852],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    const loaded = new Set<string>()
    const collect = (r: { url: () => string }) => loaded.add(new URL(r.url()).pathname)
    page.on('response', collect)
    await page.goto('/', { waitUntil: 'networkidle' })
    const sample = await page.evaluate(async () => {
      await document.fonts.ready
      const hero = document.querySelector<HTMLImageElement>('.hero-img')!
      await hero.decode()
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
      return {
        hero: new URL(hero.currentSrc).pathname,
        domReadyMs: Math.round(nav.domContentLoadedEventEnd),
        loadMs: Math.round(nav.loadEventEnd),
      }
    })
    page.off('response', collect)
    const bytes = [...loaded].reduce(
      (n, path) => n + statSync(join('dist', path === '/' ? 'index.html' : path)).size,
      0,
    )
    expect(bytes).toBeLessThan(3_000_000)
    expect(loaded.size).toBeLessThan(25)
    measures.push({
      width,
      height,
      ...sample,
      requests: loaded.size,
      bytesBeforeTransportCompression: bytes,
    })
  }
  if (process.env.CAPTURE_DIR) {
    mkdirSync('docs/evidence', { recursive: true })
    writeFileSync(
      'docs/evidence/viewport.json',
      JSON.stringify(
        {
          scope:
            'One isolated Playwright sample per viewport, dist files fulfilled in-process. Includes browser speculative/lazy fetches. Not a network benchmark, Lighthouse or Safari.',
          measures,
        },
        null,
        2,
      ) + '\n',
    )
  }
})
