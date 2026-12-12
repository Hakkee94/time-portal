import AxeBuilder from '@axe-core/playwright'
import { test, expect } from './fixture.ts'
import { load } from '../src/catalog.ts'
import { route } from '../src/domain.ts'

test('city → year → source → gallery → keyboard → exact next URL', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Город', { exact: true }).selectOption('paris')
  await page.getByLabel('Год', { exact: true }).selectOption('1889')
  await page.getByRole('button', { name: 'Открыть портал' }).click()
  await expect(page).toHaveURL(/city\/paris\/1889\/$/)
  await page.locator('.cite').first().click()
  await expect(page.locator('.sources')).toHaveAttribute('open', '')
  await expect(page.locator('.sources li:target')).toBeVisible()
  await page.locator('.gallery button').first().click()
  const d = page.locator('.viewer')
  await expect(d).toBeVisible()
  await expect(d.locator('img')).toHaveJSProperty('complete', true)
  await page.keyboard.press('ArrowRight')
  await expect(d.locator('[data-position]')).toHaveText(/^2 \//)
  await page.keyboard.press('Escape')
  await expect(d).toBeHidden()
  await page.locator('.track [aria-current]').press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/city\/paris\/1920\/$/)
})

test('filters search + sort + empty + reset and city preview', async ({ page }) => {
  await page.goto('/explore/?era=early')
  expect(await page.locator('.city-tile:visible').count()).toBeGreaterThan(0)
  await page.locator('select[name=era]').selectOption('industrial')
  await page.locator('select[name=region]').selectOption('europe')
  await page.locator('select[name=order]').selectOption('last')
  await page.getByRole('searchbox').fill('Париж')
  await expect(page.locator('.city-tile:visible')).toHaveCount(1)
  await expect(page.locator('.tile-years a:visible')).toHaveText('1889')
  await page.getByRole('searchbox').fill('zzzz')
  await expect(page.locator('[data-empty]')).toBeVisible()
  await page.locator('[data-reset]').click()
  await expect(page.locator('.city-tile:visible')).toHaveCount(load().cities.length)
  await page.locator('.tile-main[href="/city/moscow/"]').click()
  await page.locator('[data-preview][data-year="1913"]').click()
  await expect(page.locator('[data-panel="1913"]')).toBeVisible()
  await page.locator('[data-preview][data-year="1913"]').press('ArrowRight')
  await expect(page.locator('[data-panel="1957"]')).toBeVisible()
  await expect(page).toHaveURL(/\?year=1957$/)
  await page.reload()
  await page.getByRole('link', { name: 'Открыть портал' }).click()
  await expect(page).toHaveURL(/moscow\/1957\/$/)
})

test('save, language, persistence, share and remove; history is separate', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/city/tokyo/1964/')
  await page.locator('.save').click()
  await expect(page.locator('.save')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.lang').click()
  await expect(page).toHaveURL(/\/en\/city\/tokyo\/1964\/$/)
  await page.locator('.major-nav a[href="/en/collection/"]').click()
  await page.reload()
  const saved = page.locator('[data-bookmarks]')
  await expect(saved.locator('h3')).toHaveText('Tokyo')
  await saved.locator('.share').click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'https://museum.test/en/city/tokyo/1964/',
  )
  await saved.locator('.save').click()
  await expect(saved.locator('article')).toHaveCount(0)
  await expect(page.locator('[data-empty]')).toBeVisible()
  await expect(page.locator('[data-recent] h3')).toHaveText('Tokyo')
  await page.goto('/')
  await expect(page).toHaveURL(/\/en\/$/)
})

test('shuffle avoids recently visited journeys', async ({ page }) => {
  const seen = new Set<string>()
  await page.goto('/')
  for (let i = 0; i < 5; i++) {
    await page.locator('[data-shuffle]').click()
    await expect(page.locator('.story')).toBeVisible()
    const route = await page.locator('.story').getAttribute('data-id')
    expect(seen.has(route!)).toBeFalsy()
    seen.add(route!)
  }
})

test.describe('progressive enhancement', () => {
  test.use({ javaScriptEnabled: false })
  test('story, references and timeline do not need JavaScript', async ({ page }) => {
    await page.goto('/city/paris/1889/')
    await expect(page.locator('.cover-title')).toBeVisible()
    await page.locator('.sources summary').click()
    await expect(page.locator('.sources a').first()).toBeVisible()
    await page.locator('.track a[data-year="1920"]').click()
    await expect(page).toHaveURL(/paris\/1920\/$/)
  })
})

test('all local gallery media decode successfully', async ({ page }) => {
  await page.goto('/')
  const files = [
    ...new Set(load().gallery.items.flatMap((a) => [a.path, a.thumb].filter(Boolean) as string[])),
  ]
  for (let i = 0; i < files.length; i += 12) {
    const failed = await page.evaluate(
      async (files) => {
        const rows = await Promise.all(
          files.map(async (url) => {
            const img = new Image()
            img.src = url
            try {
              await img.decode()
              return null
            } catch {
              return url
            }
          }),
        )
        return rows.filter(Boolean)
      },
      files.slice(i, i + 12),
    )
    expect(failed).toEqual([])
  }
})

test.describe('touch and reduced motion', () => {
  test.use({
    viewport: { width: 393, height: 852 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })
  test('iPhone size: menu, journey, comparison and archive', async ({ page }) => {
    await page.goto('/')
    await page.locator('.menu-toggle').tap()
    await page.locator('.major-nav a[href="/explore/"]').tap()
    await page.getByRole('searchbox').fill('Берлин')
    await page.locator('.tile-years a:visible').filter({ hasText: '1989' }).tap()
    await expect(page.locator('.cover-main')).toBeVisible()
    expect(
      await page.evaluate(() => getComputedStyle(document.querySelector('.cover-main')!).animationName),
    ).toBe('none')
    await page.getByRole('slider').scrollIntoViewIfNeeded()
    const b = (await page.getByRole('slider').boundingBox())!
    await page.touchscreen.tap(b.x + b.width * 0.84, b.y + b.height / 2)
    expect(Number(await page.getByRole('slider').inputValue())).toBeGreaterThan(50)
    await page.getByRole('slider').press('Home')
    await expect(page.getByRole('slider')).toHaveValue('15')
    await page.locator('.comparison-notes button').last().tap()
    await expect(page.locator('.viewer')).toBeVisible()
    await page.locator('[data-dismiss]').tap()
    await expect(page.locator('.viewer')).toBeHidden()
  })
})

test('all image comparison controls move their divider', async ({ page }) => {
  for (const pair of load().gallery.comparisons) {
    await page.goto(route('en', pair.city, pair.year))
    const input = page.getByRole('slider')
    await input.press('Home')
    const x = (await page.locator('.divider').boundingBox())!.x
    await input.press('End')
    expect((await page.locator('.divider').boundingBox())!.x).toBeGreaterThan(x)
  }
})

test('supported accessibility rules on all key templates', async ({ page }) => {
  test.setTimeout(90_000)
  for (const path of [
    '/',
    '/explore/',
    '/collection/',
    '/city/tokyo/',
    '/city/paris/1889/',
    '/en/city/berlin/1989/',
    '/about/',
  ]) {
    await page.goto(path)
    const report = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    const issues = report.violations.map((v) => ({
      id: v.id,
      selectors: v.nodes.slice(0, 3).map((n) => n.target),
      help: v.help,
    }))
    expect.soft(issues, path).toEqual([])
  }
})

test('unknown year is a real 404 and points back to the museum', async ({ page }) => {
  const response = await page.goto('/city/paris/0000/')
  expect(response?.status()).toBe(404)
  await expect(page.locator('h1')).toHaveText('404')
  await page.locator('main a[href="/explore/"]').click()
  await expect(page.locator('.catalog')).toBeVisible()
})

test('broken local history does not block the interface', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem('portal:v1:saved', 'not JSON')
    localStorage.setItem('portal:v1:recent', '["../../bad"]')
  })
  await page.goto('/collection/')
  await expect(page.locator('[data-empty]')).toBeVisible()
  await page.goto('/city/paris/1889/')
  await page.locator('.save').click()
  await expect(page.locator('.save')).toHaveAttribute('aria-pressed', 'true')
})
