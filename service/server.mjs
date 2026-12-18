import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { progressCsv } from '../src/lib/progress.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DIST_DIR = path.join(ROOT, 'dist')
const PUBLIC_DIR = path.join(ROOT, 'public')
const DATA_DIR = path.join(ROOT, 'data')
const UPLOAD_DIR = path.join(PUBLIC_DIR, 'uploads')
const STORE_PATH = path.join(DATA_DIR, 'checkin-store.json')
const PORT = Number(process.env.PORT || 3056)
const HOST = process.env.HOST || '127.0.0.1'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
}

function loadStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) return { sites: [], records: [] }
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'))
    return {
      sites: Array.isArray(parsed.sites) ? parsed.sites : [],
      records: Array.isArray(parsed.records) ? parsed.records : [],
    }
  } catch {
    return { sites: [], records: [] }
  }
}

function saveStore(state) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const payload = {
    sites: Array.isArray(state.sites) ? state.sites : [],
    records: Array.isArray(state.records) ? state.records : [],
    updatedAt: new Date().toISOString(),
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(payload, null, 2), 'utf8')
  return payload
}

async function persistDataUrl(dataUrl, prefix) {
  if (!String(dataUrl || '').startsWith('data:image/')) return String(dataUrl || '')
  fs.mkdirSync(UPLOAD_DIR, { recursive: true })
  const match = String(dataUrl).match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/)
  if (!match) return ''
  const buf = Buffer.from(match[2], 'base64')
  const filename = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.webp`
  await sharp(buf)
    .rotate()
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 85 })
    .toFile(path.join(UPLOAD_DIR, filename))
  return `/uploads/${filename}`
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}

async function readJsonBody(req, limitBytes = 14 * 1024 * 1024) {
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > limitBytes) {
      const err = new Error('上传体积过大')
      err.status = 413
      throw err
    }
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  return text ? JSON.parse(text) : {}
}

function serveFrom(baseDir, pathname) {
  const safePath = path.normalize(pathname === '/' ? '/index.html' : pathname).replace(/^(\.\.[/\\])+/, '')
  const target = path.join(baseDir, safePath)
  if (target.startsWith(baseDir) && fs.existsSync(target) && fs.statSync(target).isFile()) return target
  return null
}

function serveStatic(res, pathname) {
  let filePath = serveFrom(PUBLIC_DIR, pathname) || serveFrom(DIST_DIR, pathname)
  if (!filePath && fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    filePath = path.join(DIST_DIR, 'index.html')
  }
  if (!filePath) {
    sendJson(res, 404, { error: 'Not Found' })
    return
  }
  const ext = path.extname(filePath).toLowerCase()
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' || pathname.startsWith('/uploads/') ? 'no-cache' : 'public, max-age=3600',
  })
  fs.createReadStream(filePath).pipe(res)
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`)
    const pathname = url.pathname

    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, { ok: true, service: 'fengniao-site-checkin' })
      return
    }

    if (req.method === 'GET' && pathname === '/api/store') {
      sendJson(res, 200, loadStore())
      return
    }

    if (req.method === 'POST' && pathname === '/api/sites') {
      try {
        const body = await readJsonBody(req)
        const store = loadStore()
        const id = String(body.id || '').trim().slice(0, 16)
        const name = String(body.name || '').trim().slice(0, 32)
        if (!id || !name) {
          sendJson(res, 400, { error: '点位编号和名称不能为空' })
          return
        }
        const refUrl = body.referenceDataUrl
          ? await persistDataUrl(body.referenceDataUrl, 'ref')
          : String(body.reference || '/references/backdrop.svg')
        const site = {
          id,
          name,
          zone: String(body.zone || '主会场').trim().slice(0, 20),
          worker: String(body.worker || '现场师傅').trim().slice(0, 16),
          due: String(body.due || '18:00').trim().slice(0, 10),
          checks: Array.isArray(body.checks)
            ? body.checks.map((c) => String(c).trim()).filter(Boolean).slice(0, 6)
            : ['主结构', '画面平整'],
          reference: refUrl,
        }
        const nextSites = [...store.sites.filter((s) => s.id !== site.id), site]
        saveStore({ sites: nextSites, records: store.records })
        sendJson(res, 200, { ok: true, site, sites: nextSites })
      } catch (err) {
        sendJson(res, err?.status || 400, { error: err?.message || '新建点位失败' })
      }
      return
    }

    if (req.method === 'POST' && pathname === '/api/sites/batch') {
      try {
        const body = await readJsonBody(req)
        const incoming = Array.isArray(body.sites) ? body.sites : []
        const store = loadStore()
        const existingIds = new Set(store.sites.map((s) => s.id))
        const merged = [...store.sites, ...incoming.filter((s) => s?.id && !existingIds.has(s.id))]
        saveStore({ sites: merged, records: store.records })
        sendJson(res, 200, { ok: true, sites: merged })
      } catch (err) {
        sendJson(res, err?.status || 400, { error: err?.message || '导入点位失败' })
      }
      return
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/sites/')) {
      const id = decodeURIComponent(pathname.slice('/api/sites/'.length))
      const store = loadStore()
      const nextSites = store.sites.filter((s) => s.id !== id)
      const nextRecords = store.records.filter((r) => r.siteId !== id)
      saveStore({ sites: nextSites, records: nextRecords })
      sendJson(res, 200, { ok: true, sites: nextSites, records: nextRecords })
      return
    }

    if (req.method === 'POST' && pathname === '/api/checkins') {
      try {
        const body = await readJsonBody(req)
        const store = loadStore()
        const siteId = String(body.siteId || '').trim()
        if (!siteId) {
          sendJson(res, 400, { error: '缺少点位编号' })
          return
        }
        const photoUrl = body.photo?.startsWith('data:image/')
          ? await persistDataUrl(body.photo, `checkin-${siteId}`)
          : String(body.photo || '')
        const diffUrl = body.diffOverlay?.startsWith('data:image/')
          ? await persistDataUrl(body.diffOverlay, `diff-${siteId}`)
          : String(body.diffOverlay || '')

        const record = {
          id: `rec-${Date.now()}`,
          siteId,
          status: ['done', 'missing', 'mismatch'].includes(body.status) ? body.status : 'done',
          score: Number.isFinite(Number(body.score)) ? Number(body.score) : 100,
          changedRatio: Number.isFinite(Number(body.changedRatio)) ? Number(body.changedRatio) : 0,
          missingChecks: Array.isArray(body.missingChecks) ? body.missingChecks.map(String) : [],
          note: String(body.note || '').trim().slice(0, 120),
          photo: photoUrl,
          diffOverlay: diffUrl,
          createdAt: new Date().toISOString(),
          scope: '项目内部',
        }
        const nextRecords = [...store.records, record]
        saveStore({ sites: store.sites, records: nextRecords })
        sendJson(res, 200, { ok: true, record, records: nextRecords })
      } catch (err) {
        sendJson(res, err?.status || 400, { error: err?.message || '打卡提交失败' })
      }
      return
    }

    if (req.method === 'PATCH' && pathname.startsWith('/api/checkins/')) {
      try {
        const recId = decodeURIComponent(pathname.slice('/api/checkins/'.length))
        const body = await readJsonBody(req)
        const store = loadStore()
        const nextRecords = store.records.map((r) =>
          r.id === recId || r.siteId === recId
            ? {
                ...r,
                status: ['done', 'missing', 'mismatch'].includes(body.status) ? body.status : r.status,
                note: typeof body.note === 'string' ? body.note.slice(0, 120) : r.note,
              }
            : r
        )
        saveStore({ sites: store.sites, records: nextRecords })
        sendJson(res, 200, { ok: true, records: nextRecords })
      } catch (err) {
        sendJson(res, err?.status || 400, { error: err?.message || '复核更新失败' })
      }
      return
    }

    if (req.method === 'GET' && pathname === '/api/export.csv') {
      const store = loadStore()
      const csv = progressCsv(store.sites, store.records)
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="site-checkin-progress.csv"',
        'Cache-Control': 'no-store',
      })
      res.end(csv)
      return
    }

    if (req.method === 'GET') {
      serveStatic(res, pathname)
      return
    }

    sendJson(res, 404, { error: 'Not Found' })
  })
}

const isEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isEntry) {
  const server = createServer()
  server.listen(PORT, HOST, () => {
    console.log(`[item28] listening on http://${HOST}:${PORT}`)
  })
}
