import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { acceptanceLedgerCsv, latestBySite, progressCsv, summarize } from '../src/lib/progress.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DIST_DIR = path.join(ROOT, 'dist')
const PUBLIC_DIR = path.join(ROOT, 'public')
const DATA_DIR = path.join(ROOT, 'data')
const UPLOAD_DIR = path.join(PUBLIC_DIR, 'uploads')
const STORE_PATH = path.join(DATA_DIR, 'checkin-store.json')
const PORT = Number(process.env.PORT || 3056)
const HOST = process.env.HOST || '127.0.0.1'

const DEFAULT_SITES = [
  { id: 'A-01', name: '主入口签到背板', zone: 'A 厅入口', worker: '陈师傅', due: '10:30', checks: ['主题背板', '签到桌', '指引牌'], reference: '/references/backdrop.svg' },
  { id: 'A-02', name: '导师席桌牌', zone: 'A 厅后排', worker: '陈师傅', due: '11:00', checks: ['6 席桌牌', '答疑指引'], reference: '/references/desk.svg' },
  { id: 'A-03', name: '作品展示屏', zone: 'A 厅左侧', worker: '王师傅', due: '11:30', checks: ['显示屏', '投屏线', '作品页'], reference: '/references/screen.svg' },
  { id: 'A-04', name: '订单展示墙', zone: 'A 厅右侧', worker: '王师傅', due: '12:00', checks: ['展板平整', '分值标签'], reference: '/references/wall.svg' },
  { id: 'B-01', name: '入口导视组合', zone: 'B 厅入口', worker: '李师傅', due: '10:30', checks: ['入口背板', '方向导视', '迎宾台'], reference: '/references/backdrop.svg' },
  { id: 'B-02', name: '路演主舞台', zone: 'B 厅中央', worker: '赵师傅', due: '13:00', checks: ['舞台地毯', '话筒', '返看屏'], reference: '/references/screen.svg' },
  { id: 'B-03', name: '面光与吊点', zone: 'B 厅顶部', worker: '赵师傅', due: '13:30', checks: ['面光灯', '安全绳', '配电箱'], reference: '/references/light.svg' },
  { id: 'C-01', name: '文创市集标准展位', zone: '外场东侧', worker: '周师傅', due: '14:00', checks: ['门头', '展台', '价目牌'], reference: '/references/booth.svg' },
]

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

function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

function loadStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return saveStore({ sites: DEFAULT_SITES, records: [], notifications: [] })
    }
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'))
    return {
      sites: Array.isArray(parsed.sites) ? parsed.sites : DEFAULT_SITES,
      records: Array.isArray(parsed.records) ? parsed.records : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    }
  } catch {
    return { sites: DEFAULT_SITES, records: [], notifications: [] }
  }
}

function saveStore(state) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const payload = {
    sites: Array.isArray(state.sites) ? state.sites : [],
    records: Array.isArray(state.records) ? state.records : [],
    notifications: Array.isArray(state.notifications) ? state.notifications : [],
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
    .webp({ quality: 86 })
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

function serveStatic(res, pathname, method = 'GET') {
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
  if (method === 'HEAD') {
    res.end()
    return
  }
  fs.createReadStream(filePath).pipe(res)
}

function renderLedgerHtml(sites, records, notifications) {
  const latest = latestBySite(records)
  const sum = summarize(sites, records)
  const statusNames = { done: '验收通过', missing: '缺项待补', mismatch: '与效果图不符', pending: '待打卡' }
  const latestNotif = new Map()
  for (const n of notifications) latestNotif.set(n.siteId, n)
  const rowsHtml = sites
    .map((s) => {
      const r = latest.get(s.id)
      const st = r?.status || 'pending'
      const nf = latestNotif.get(s.id)
      return `<tr>
        <td><b>${escHtml(s.id)}</b></td>
        <td>${escHtml(s.name)}</td>
        <td>${escHtml(s.zone)}</td>
        <td>${escHtml(s.worker)}</td>
        <td>${escHtml(st === 'done' ? statusNames.done : statusNames[st])}</td>
        <td style="text-align:right">${typeof r?.score === 'number' ? `${r.score}%` : '—'}</td>
        <td>${escHtml(r?.watermarkTime || (r ? new Date(r.createdAt).toLocaleString('zh-CN', { hour12: false }) : '—'))}</td>
        <td>${escHtml(r?.note || '')}</td>
        <td>${escHtml(nf ? (nf.status === 'resolved' ? '整改已完成' : nf.message) : '—')}</td>
      </tr>`
    })
    .join('')
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>蜂鸟创意 · 施工进度与现场验收台账</title>
  <style>
    body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#18181b;margin:28px;line-height:1.5}
    .head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0f766e;padding-bottom:10px;margin-bottom:16px}
    h1{font-size:20px;margin:0} .meta{font-size:12.5px;color:#64646c}
    .kpis{display:flex;gap:18px;margin-bottom:14px;font-size:13px;background:#faf9f6;border:1px solid #e5e3dc;padding:10px 14px;border-radius:8px}
    table{width:100%;border-collapse:collapse;font-size:12px}
    th,td{border:1px solid #dcdad2;padding:7px 8px;text-align:left} th{background:#f3f4f6}
    .noprint{margin-bottom:14px} .btn{padding:6px 12px;border:1px solid #0f766e;background:rgba(15,118,110,.05);color:#0b5c56;border-radius:6px;cursor:pointer;font-weight:600}
    @media print{.noprint{display:none}body{margin:0}}
  </style></head><body>
  <div class="noprint"><button class="btn" onclick="window.print()">打印 / 另存为验收台账 PDF</button></div>
  <div class="head"><div><h1>蜂鸟创意 · 施工进度与现场验收正式台账</h1><div class="meta">项目施工验收记录</div></div><div class="meta">导出时间：${escHtml(new Date().toLocaleString('zh-CN', { hour12: false }))}</div></div>
  <div class="kpis"><span>总工序点位：<b>${sum.total}</b></span><span>验收通过：<b>${sum.done}</b> (${sum.percent}%)</span><span>缺项待补：<b>${sum.missing}</b></span><span>与效果图不符：<b>${sum.mismatch}</b></span><span>未打卡：<b>${sum.pending}</b></span><span>联动通知记录：<b>${notifications.length}</b> 条</span></div>
  <table><thead><tr><th>编号</th><th>工序/点位</th><th>区域</th><th>责任人</th><th>状态</th><th>图像匹配</th><th>照片水印时间</th><th>现场说明</th><th>整改/催办联动</th></tr></thead><tbody>${rowsHtml}</tbody></table>
  </body></html>`
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`)
    const pathname = url.pathname

    if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/api/health') {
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
        saveStore({ ...store, sites: nextSites })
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
        saveStore({ ...store, sites: merged })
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
      const nextNotifications = store.notifications.filter((n) => n.siteId !== id)
      saveStore({ sites: nextSites, records: nextRecords, notifications: nextNotifications })
      sendJson(res, 200, { ok: true, sites: nextSites, records: nextRecords, notifications: nextNotifications })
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
        const site = store.sites.find((s) => s.id === siteId)
        const photoUrl = body.photo?.startsWith('data:image/')
          ? await persistDataUrl(body.photo, `checkin-${siteId}`)
          : String(body.photo || '')
        const diffUrl = body.diffOverlay?.startsWith('data:image/')
          ? await persistDataUrl(body.diffOverlay, `diff-${siteId}`)
          : String(body.diffOverlay || '')

        const nowIso = new Date().toISOString()
        const record = {
          id: `rec-${Date.now()}`,
          siteId,
          status: ['done', 'missing', 'mismatch'].includes(body.status) ? body.status : 'done',
          score: Number.isFinite(Number(body.score)) ? Number(body.score) : 100,
          changedRatio: Number.isFinite(Number(body.changedRatio)) ? Number(body.changedRatio) : 0,
          missingChecks: Array.isArray(body.missingChecks) ? body.missingChecks.map(String) : [],
          watermarkTime: String(body.watermarkTime || new Date(nowIso).toLocaleString('zh-CN', { hour12: false })).slice(0, 40),
          note: String(body.note || '').trim().slice(0, 120),
          photo: photoUrl,
          diffOverlay: diffUrl,
          createdAt: nowIso,
          scope: '项目团队成员可见',
        }
        const nextRecords = [...store.records, record]
        let nextNotifications = [...store.notifications]

        // 自动联动：异常不符或缺项立即派发整改通知；打卡合格自动闭环历史整改单
        if (record.status === 'mismatch' || record.status === 'missing') {
          const worker = site?.worker || '现场师傅'
          const siteName = site?.name || siteId
          const kind = record.status === 'mismatch' ? 'anomaly_rectify' : 'missing_supplement'
          const msg =
            record.status === 'mismatch'
              ? `【异常整改】${siteId} ${siteName} 图像比对不符（匹配 ${record.score}%），请 ${worker} 按效果图返工重拍`
              : `【缺项补齐】${siteId} ${siteName} 缺少 ${record.missingChecks.join('、') || '核验项'}，请 ${worker} 补齐后复检`
          nextNotifications.push({
            id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            siteId,
            siteName,
            worker,
            kind,
            status: 'sent',
            message: msg,
            createdAt: nowIso,
          })
        } else if (record.status === 'done') {
          nextNotifications = nextNotifications.map((n) =>
            n.siteId === siteId && n.status === 'sent' ? { ...n, status: 'resolved', resolvedAt: nowIso } : n
          )
        }

        saveStore({ sites: store.sites, records: nextRecords, notifications: nextNotifications })
        sendJson(res, 200, { ok: true, record, records: nextRecords, notifications: nextNotifications })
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
        const nowIso = new Date().toISOString()
        let targetSiteId = ''
        const nextRecords = store.records.map((r) => {
          if (r.id === recId || r.siteId === recId) {
            targetSiteId = r.siteId
            return {
              ...r,
              status: ['done', 'missing', 'mismatch'].includes(body.status) ? body.status : r.status,
              note: typeof body.note === 'string' ? body.note.slice(0, 120) : r.note,
            }
          }
          return r
        })
        let nextNotifications = [...store.notifications]
        if (targetSiteId && body.status === 'done') {
          nextNotifications = nextNotifications.map((n) =>
            n.siteId === targetSiteId && n.status === 'sent' ? { ...n, status: 'resolved', resolvedAt: nowIso } : n
          )
        } else if (targetSiteId && (body.status === 'mismatch' || body.status === 'missing')) {
          const site = store.sites.find((s) => s.id === targetSiteId)
          nextNotifications.push({
            id: `ntf-${Date.now()}`,
            siteId: targetSiteId,
            siteName: site?.name || targetSiteId,
            worker: site?.worker || '现场师傅',
            kind: body.status === 'mismatch' ? 'anomaly_rectify' : 'missing_supplement',
            status: 'sent',
            message: `【复核退回整改】${targetSiteId} ${site?.name || ''} 经负责人复核需整改，已通知 ${site?.worker || '责任师傅'}`,
            createdAt: nowIso,
          })
        }
        saveStore({ sites: store.sites, records: nextRecords, notifications: nextNotifications })
        sendJson(res, 200, { ok: true, records: nextRecords, notifications: nextNotifications })
      } catch (err) {
        sendJson(res, err?.status || 400, { error: err?.message || '复核更新失败' })
      }
      return
    }

    if (req.method === 'POST' && pathname === '/api/notifications/dispatch') {
      try {
        const body = await readJsonBody(req)
        const store = loadStore()
        const latest = latestBySite(store.records)
        const mode = String(body.mode || 'all_open')
        const targetId = body.siteId ? String(body.siteId).trim() : ''
        const nowIso = new Date().toISOString()
        const created = []

        for (const site of store.sites) {
          if (targetId && site.id !== targetId) continue
          const rec = latest.get(site.id)
          const st = rec?.status || 'pending'
          if (mode === 'urge_pending' && st !== 'pending') continue
          if (mode === 'rectify_issues' && st !== 'mismatch' && st !== 'missing') continue
          if (mode === 'all_open' && st === 'done') continue

          const kind = st === 'pending' ? 'urge_pending' : st === 'mismatch' ? 'anomaly_rectify' : 'missing_supplement'
          const msg =
            st === 'pending'
              ? `【未完成催办】工序 ${site.id} ${site.name}（计划 ${site.due || '今日'}）尚未打卡，已联动提醒 ${site.worker}`
              : `【异常整改单】工序 ${site.id} ${site.name} 状态为${st === 'mismatch' ? '与效果图不符' : '缺项'}，已通知 ${site.worker} 限期整改重拍`
          created.push({
            id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            siteId: site.id,
            siteName: site.name,
            worker: site.worker,
            kind,
            status: 'sent',
            message: body.message ? String(body.message).slice(0, 140) : msg,
            createdAt: nowIso,
          })
        }

        const nextNotifications = [...store.notifications, ...created]
        saveStore({ ...store, notifications: nextNotifications })
        sendJson(res, 200, { ok: true, dispatchedCount: created.length, notifications: nextNotifications })
      } catch (err) {
        sendJson(res, err?.status || 400, { error: err?.message || '通知派发失败' })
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

    if (req.method === 'GET' && pathname === '/api/ledger.csv') {
      const store = loadStore()
      const csv = acceptanceLedgerCsv(store.sites, store.records, store.notifications)
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="site-acceptance-ledger.csv"',
        'Cache-Control': 'no-store',
      })
      res.end(csv)
      return
    }

    if (req.method === 'GET' && pathname === '/api/ledger.html') {
      const store = loadStore()
      const html = renderLedgerHtml(store.sites, store.records, store.notifications)
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      res.end(html)
      return
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      serveStatic(res, pathname, req.method)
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
