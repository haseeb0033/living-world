import { lab } from './lab.js'
import { voice } from './voice.js'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { command } from './engine.js'
import { talk } from './presentation.js'

const mime = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
}
const zipped = new Map()
http
  .createServer(async (req, res) => {
    let url
    try {
      url = new URL(req.url, 'http://localhost')
    } catch {
      return res.writeHead(400).end()
    }
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    const json = (v, code = 200) => {
      const b = Buffer.from(JSON.stringify(v)),
        compress = b.length > 1000 && req.headers['accept-encoding']?.includes('gzip')
      res.writeHead(code, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        ...(compress ? { 'Content-Encoding': 'gzip' } : {}),
      })
      res.end(compress ? gzipSync(b, { level: 2 }) : b)
    }
    try {
      if (url.pathname.startsWith('/api/')) {
        if (!['GET', 'POST'].includes(req.method)) return json({ error: 'Method not allowed' }, 405)
        if (
          req.method === 'POST' &&
          (!req.headers['content-type']?.startsWith('application/json') ||
            req.headers['sec-fetch-site'] === 'cross-site')
        )
          return json({ error: 'Invalid request' }, 403)
        if (req.method === 'POST') {
          let raw = ''
          for await (const chunk of req) {
            raw += chunk
            if (raw.length > 10000) return json({ error: 'Request too large' }, 413)
          }
          const d = JSON.parse(raw)
          if (!d || typeof d !== 'object' || Array.isArray(d))
            return json({ error: 'Invalid input' }, 400)
          const action = url.pathname.slice(5)
          if (action === 'lab') return json(lab(d))
          if (action === 'voice') {
            try {
              const mp3 = await voice(d)
              res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' })
              return res.end(mp3)
            } catch {
              return json({ error: 'Speech unavailable' }, 503)
            }
          }
          if (action === 'talk') return json(talk(await command(), d.id, d.message))
          if (
            !['continuous', 'stop', 'brain', 'mode', 'next', 'reset', 'speed', 'influence'].includes(
              action
            )
          )
            return json({ error: 'Invalid action' }, 400)
          return json(await command(action, d))
        }
        if (url.pathname === '/api/lab') return json(lab())
        if (url.pathname !== '/api/world') return json({ error: 'Not found' }, 404)
        return json(await command('world', {}, url.searchParams.get('since')))
      }
      if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end()
      const filename = path.resolve('dist', url.pathname === '/' ? 'index.html' : '.' + url.pathname)
      if (
        !filename.startsWith(path.resolve('dist') + path.sep) ||
        !fs.existsSync(filename) ||
        !fs.statSync(filename).isFile()
      )
        return res.writeHead(404).end()
      const ext = path.extname(filename)
      res.setHeader('Content-Type', mime[ext] || 'application/octet-stream')
      res.setHeader('Cache-Control', ext === '.html' ? 'no-cache' : 'public,max-age=3600')
      if (ext === '.html') {
        // The first response includes the same public state as /api/world. No extra API round trip.
        const payload = JSON.stringify(await command()).replaceAll('<', '\\u003c')
        const html = fs
          .readFileSync(filename, 'utf8')
          .replace(
            '</body>',
            () => '<script id="town-state" type="application/json">' + payload + '</script></body>'
          )
        res.setHeader('Cache-Control', 'private, no-store')
        res.setHeader('Vary', 'Accept-Encoding')
        if (req.headers['accept-encoding']?.includes('gzip')) {
          res.setHeader('Content-Encoding', 'gzip')
          return res.end(gzipSync(html, { level: 3 }))
        }
        return res.end(html)
      }
      if (/\.(glb|js|css)$/.test(filename) && req.headers['accept-encoding']?.includes('gzip')) {
        if (!zipped.has(filename)) zipped.set(filename, gzipSync(fs.readFileSync(filename)))
        res.setHeader('Content-Encoding', 'gzip')
        res.end(zipped.get(filename))
      } else fs.createReadStream(filename).pipe(res)
    } catch (e) {
      json({ error: e instanceof SyntaxError ? 'Invalid input' : e.message }, 400)
    }
  })
  .listen(
    Number(process.env.PORT || 3000),
    process.argv.includes('--cloud') ? '0.0.0.0' : process.env.HOST || '127.0.0.1',
    () => console.log('Living World listening on ' + (process.env.PORT || 3000))
  )
