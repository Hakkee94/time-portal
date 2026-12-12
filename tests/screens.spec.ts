import { test, expect } from './fixture.ts'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const frames = [
  ['home-desktop', '/', 1440, 900, ''],
  ['home-mobile', '/', 393, 852, ''],
  ['catalog-desktop', '/explore/', 1440, 1000, ''],
  ['catalog-mobile', '/en/explore/', 393, 852, ''],
  ['journey-desktop', '/city/paris/1889/', 1440, 900, ''],
  ['journey-mobile', '/city/moscow/1957/', 393, 852, ''],
  ['city-desktop', '/en/city/tokyo/', 1440, 970, ''],
  ['archive-mobile', '/city/paris/1889/', 393, 852, '.gallery'],
  ['rome-mobile', '/city/rome/100/', 393, 852, ''],
  ['rome-desktop', '/city/rome/100/', 1440, 900, ''],
  ['daily', '/city/paris/1889/', 1440, 980, '.daily'],
  ['compare-paris', '/city/paris/1889/', 1440, 960, '.comparison'],
  ['compare-mobile', '/city/berlin/1989/', 393, 852, '.comparison'],
  ['compare-desktop', '/en/city/berlin/1989/', 1440, 950, '.comparison'],
  ['locator-mobile', '/en/city/yerevan/1965/', 393, 852, ''],
  ['home-4k', '/', 3840, 2160, ''],
] as const

test('portfolio screenshots', async ({ page }) => {
  test.setTimeout(120_000)
  const dir = process.env.CAPTURE_DIR || 'test-results/frames'
  mkdirSync(dir, { recursive: true })
  for (const [name, url, width, height, focus] of frames) {
    expect(existsSync(join('dist', url, 'index.html'))).toBeTruthy()
    await page.setViewportSize({ width, height })
    const response = await page.goto(url)
    expect(response?.ok()).toBeTruthy()
    if (focus) await page.locator(focus).evaluate((el) => el.scrollIntoView({ block: 'start' }))
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(
        [...document.images]
          .filter((img) => {
            const r = img.getBoundingClientRect()
            return r.bottom > 0 && r.top < window.innerHeight
          })
          .map((img) => img.decode()),
      )
    })
    await page.screenshot({
      path: join(dir, name + '.jpg'),
      type: 'jpeg',
      quality: 90,
      animations: 'disabled',
    })
    expect
      .soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), name)
      .toBeLessThanOrEqual(0)
  }
})
