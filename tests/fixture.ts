import { test as base, expect } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const config = JSON.parse(readFileSync('vercel.json', 'utf-8'))
const headers = Object.fromEntries(
  config.headers[0].headers.map((i: { key: string; value: string }) => [i.key, i.value]),
)
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/*', async (r) => {
      const url = new URL(r.request().url())
      if (url.origin !== 'https://museum.test') {
        errors.push('Unexpected external dependency: ' + url.origin)
        return r.abort()
      }
      const path = join('dist', url.pathname, url.pathname.endsWith('/') ? 'index.html' : '')
      if (existsSync(path)) return r.fulfill({ path, headers })
      return r.fulfill({ path: 'dist/404.html', headers, status: 404 })
    })
    await use(page)
    expect(errors).toEqual([])
  },
})
export { expect }
