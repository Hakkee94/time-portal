// Local preview only. On Vercel the output directory is served directly.
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, relative, resolve } from 'node:path'
const root = resolve('dist')
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
}
const port = Number(process.env.PORT || 4173)
createServer((req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://localhost')
    const path = decodeURIComponent(url.pathname).replaceAll('\\', '/')
    let full = resolve(root, '.' + path)
    if (relative(root, full).startsWith('..')) throw new Error('Out of bounds')
    if (existsSync(full) && statSync(full).isDirectory()) {
      if (!path.endsWith('/')) {
        res.writeHead(308, { Location: `/${url.pathname.replace(/^\/+/, '')}/${url.search}` }).end()
        return
      }
      full = resolve(full, 'index.html')
    }
    if (!existsSync(full)) {
      full = resolve(root, '404.html')
      res.statusCode = 404
    }
    if (!existsSync(full)) {
      res.writeHead(503).end('Run npm run build first')
      return
    }
    res.setHeader('Content-Type', types[extname(full)] || 'application/octet-stream')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    createReadStream(full)
      .on('error', () => res.end())
      .pipe(res)
  } catch {
    res.writeHead(400).end('Invalid path')
  }
}).listen(port, '127.0.0.1', () => console.log(`Time Portal: http://127.0.0.1:${port}/`))
