import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const PORT = Number(process.env.PORT ?? 4173)
const scriptDir = dirname(fileURLToPath(import.meta.url))
const root = join(scriptDir, '..', 'dist')

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

function resolvePath(urlPath) {
  const cleanPath = normalize(decodeURIComponent(urlPath.split('?')[0]))
    .replace(/^(\.\.[/\\])+/, '')
    .replace(/^[/\\]+/, '')

  const candidate = cleanPath ? join(root, cleanPath) : join(root, 'index.html')
  if (existsSync(candidate) && statSync(candidate).isFile()) {
    return candidate
  }
  return join(root, 'index.html')
}

createServer((request, response) => {
  const filePath = resolvePath(request.url ?? '/')
  const type = MIME_TYPES[extname(filePath)] ?? 'application/octet-stream'

  response.writeHead(200, {
    'Cache-Control': 'no-store',
    'Content-Type': type,
  })

  createReadStream(filePath).pipe(response)
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server ready at http://127.0.0.1:${PORT}`)
})
