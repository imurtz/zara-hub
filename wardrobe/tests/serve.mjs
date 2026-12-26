import http from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
const root = path.resolve(import.meta.dirname, '../out')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain' }
/** Serves the built site the way a plain static host would. */
export const serve = (port) => new Promise((ok) => {
  const s = http.createServer(async (q, r) => {
    let p = path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname))
    if (p.endsWith('/')) p += 'index.html'
    try { const b = await readFile(path.join(root, p)); r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(b) } catch { r.writeHead(404); r.end() }
  }).listen(port, () => ok(s))
})
