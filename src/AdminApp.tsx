import { useEffect, useId, useMemo, useState } from 'react'
import {
  ArrowRight,
  Camera,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  CircleCheck,
  CircleX,
  Clipboard,
  Clock,
  Copy,
  Download,
  FilePlus,
  Grid,
  MapPin,
  Search,
  ShieldCheck,
  Trash,
  TriangleAlert,
} from 'kubai-icons-react'
import { sites as templateSites, type Site, type SiteStatus } from './data/sites'
import { latestBySite, summarize, type CheckRecord, type RectifyNotification } from './lib/progress.mjs'
import { useTheme } from './theme'

type AdminTab = 'overview' | 'tasks' | 'review'
type SiteSortKey = 'id' | 'name' | 'zone' | 'checks' | 'score' | 'status' | 'time'
type SortDir = 'none' | 'asc' | 'desc'

export const DEMO_MANUAL_EMPTY_KEY = 'item28.manual.empty'

const TAB_TITLES: Record<AdminTab, string> = {
  overview: '施工进度与现场验收',
  tasks: '点位验收台账清单',
  review: '异常与整改联动',
}

const STATUS_OPTIONS: { value: 'all' | SiteStatus; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'pending', label: '待打卡' },
  { value: 'done', label: '已完成' },
  { value: 'missing', label: '缺项' },
  { value: 'mismatch', label: '不符' },
]

const STATUS_RANK: Record<SiteStatus, number> = {
  done: 1,
  missing: 2,
  mismatch: 3,
  pending: 4,
}

const REF_PRESETS = [
  { value: '/references/backdrop.svg', label: '入口背板图' },
  { value: '/references/desk.svg', label: '桌牌导视图' },
  { value: '/references/screen.svg', label: '大屏展架图' },
  { value: '/references/booth.svg', label: '市集展位图' },
  { value: '/references/light.svg', label: '灯光吊点图' },
  { value: '/references/wall.svg', label: '主题墙面图' },
]

const PRESET_CHECKIN_TEMPLATES = [
  {
    preferredId: 'A-02',
    score: 96,
    watermarkTime: '2026-12-18 10:18:24',
    createdAt: '2026-12-18T02:18:24.000Z',
    note: '6 席导师桌牌与答疑导视现场核对一致',
  },
  {
    preferredId: 'A-03',
    score: 94,
    watermarkTime: '2026-12-18 10:42:15',
    createdAt: '2026-12-18T02:42:15.000Z',
    note: '作品展示屏投屏信号与电源线槽验收通过',
  },
  {
    preferredId: 'B-01',
    score: 95,
    watermarkTime: '2026-12-18 11:06:38',
    createdAt: '2026-12-18T03:06:38.000Z',
    note: '入口背板、方向导视与迎宾台搭设平整',
  },
]

export function buildFallbackPresetRecords(sites: Site[], existingRecords: CheckRecord[]): CheckRecord[] {
  if (!sites.length) return []
  const existingLatest = latestBySite(existingRecords)
  const usedIds = new Set<string>()
  const picked: { site: Site; tpl: (typeof PRESET_CHECKIN_TEMPLATES)[number] }[] = []

  for (const tpl of PRESET_CHECKIN_TEMPLATES) {
    const exact = sites.find((s) => s.id === tpl.preferredId && !usedIds.has(s.id) && !existingLatest.has(s.id))
    const fallback =
      exact ||
      sites.find((s) => !usedIds.has(s.id) && !existingLatest.has(s.id)) ||
      sites.find((s) => !usedIds.has(s.id) && existingLatest.get(s.id)?.status !== 'done')
    if (fallback) {
      usedIds.add(fallback.id)
      picked.push({ site: fallback, tpl })
    }
  }

  return picked.map(({ site, tpl }, idx) => ({
    id: `preset-demo-${site.id}-${idx}`,
    siteId: site.id,
    status: 'done' as const,
    score: tpl.score,
    changedRatio: Number(((100 - tpl.score) / 100).toFixed(3)),
    missingChecks: [],
    watermarkTime: tpl.watermarkTime,
    note: tpl.note,
    photo: '/media/site-overview.jpg',
    diffOverlay: '/demo/matching.png',
    createdAt: tpl.createdAt,
  }))
}

async function renderPresetWatermarkedPhoto(site: Site, tsText: string): Promise<string> {
  try {
    const img = new Image()
    img.src = '/media/site-overview.jpg'
    await img.decode()
    const scale = Math.min(1, 760 / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return '/media/site-overview.jpg'
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

    const w = canvas.width
    const h = canvas.height
    const barH = Math.max(38, Math.round(h * 0.09))
    const fs = Math.max(12, Math.round(barH * 0.34))
    const grad = ctx.createLinearGradient(0, h - barH * 1.4, 0, h)
    grad.addColorStop(0, 'rgba(15, 23, 42, 0)')
    grad.addColorStop(0.35, 'rgba(15, 23, 42, 0.68)')
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.88)')
    ctx.fillStyle = grad
    ctx.fillRect(0, h - barH * 1.4, w, barH * 1.4)
    ctx.fillStyle = '#00a58b'
    ctx.fillRect(12, h - barH + 7, 3.5, barH - 14)
    ctx.fillStyle = '#ffffff'
    ctx.font = `600 ${fs}px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`
    ctx.textBaseline = 'top'
    ctx.fillText(`${tsText}  ·  ${site.id} ${site.name}`, 22, h - barH + 6)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)'
    ctx.font = `500 ${Math.max(10, Math.round(fs * 0.82))}px -apple-system, "PingFang SC", sans-serif`
    ctx.fillText(`区域：${site.zone}  ·  责任人：${site.worker}  ·  现场施工记录`, 22, h - barH + 9 + fs)
    return canvas.toDataURL('image/jpeg', 0.85)
  } catch {
    return '/media/site-overview.jpg'
  }
}

let presetSeedLock: Promise<{ records: CheckRecord[]; notifications?: RectifyNotification[] } | null> | null = null

export async function ensurePresetDemoCheckins(
  sites: Site[],
  existingRecords: CheckRecord[]
): Promise<{ records: CheckRecord[]; notifications?: RectifyNotification[] } | null> {
  if (presetSeedLock) return presetSeedLock
  const presets = buildFallbackPresetRecords(sites, existingRecords)
  if (!presets.length) return null

  presetSeedLock = (async () => {
    let latestRecords = existingRecords
    let latestNotifs: RectifyNotification[] | undefined
    for (const item of presets) {
      const site = sites.find((s) => s.id === item.siteId)
      if (!site) continue
      const photo = await renderPresetWatermarkedPhoto(site, item.watermarkTime || '2026-12-18 10:18:24')
      const res = await fetch('/api/checkins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteId: site.id,
          status: 'done',
          score: item.score,
          changedRatio: item.changedRatio,
          missingChecks: [],
          watermarkTime: item.watermarkTime,
          note: item.note,
          photo,
          diffOverlay: '/demo/matching.png',
        }),
      })
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data.records)) latestRecords = data.records
        if (Array.isArray(data.notifications)) latestNotifs = data.notifications
      }
    }
    return { records: latestRecords, notifications: latestNotifs }
  })().finally(() => {
    presetSeedLock = null
  })

  return presetSeedLock
}

function formatRecordTime(rec: CheckRecord | undefined): string {
  if (!rec) return ''
  if (rec.watermarkTime) return rec.watermarkTime
  return new Date(rec.createdAt).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

function StatusPill({ status }: { status: SiteStatus }) {
  const label = status === 'done' ? '已完成' : status === 'missing' ? '缺项' : status === 'mismatch' ? '不符' : '待打卡'
  return (
    <span className={`pill ${status}`}>
      {status === 'done' ? <CircleCheck size={11} /> : status === 'pending' ? <Clock size={11} /> : <TriangleAlert size={11} />}
      <span>{label}</span>
    </span>
  )
}

function SortableTh({
  label,
  colKey,
  activeKey,
  dir,
  onToggle,
}: {
  label: string
  colKey: SiteSortKey
  activeKey: SiteSortKey | null
  dir: SortDir
  onToggle: (k: SiteSortKey) => void
}) {
  const isActive = activeKey === colKey && dir !== 'none'
  const ariaSort = isActive ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'
  const arrow = isActive ? (dir === 'asc' ? '↑' : '↓') : '↕'
  return (
    <th className="th-sortable" aria-sort={ariaSort} onClick={() => onToggle(colKey)}>
      <button type="button" className="th-sort-btn">
        <span>{label}</span>
        <span className="sort-arrow" aria-hidden="true">
          {arrow}
        </span>
      </button>
    </th>
  )
}

function DropMenu({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const current = options.find((o) => o.value === value)?.label || label
  return (
    <div
      className="drop-wrap"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <button
        type="button"
        className="drop-trigger"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{current}</span>
        <ChevronDown size={12} />
      </button>
      {open && (
        <div className="drop-menu" id={id} role="listbox" aria-label={label}>
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={value === opt.value}
              className={value === opt.value ? 'selected' : ''}
              onClick={() => {
                onChange(opt.value)
                setOpen(false)
              }}
            >
              <span>{opt.label}</span>
              {value === opt.value && <CircleCheck size={12} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function AdminApp({
  sites,
  records,
  notifications,
  onSitesChange,
  onRecordsChange,
  onNotificationsChange,
  onOpenMobile,
}: {
  sites: Site[]
  records: CheckRecord[]
  notifications: RectifyNotification[]
  onSitesChange: (next: Site[]) => void
  onRecordsChange: (next: CheckRecord[]) => void
  onNotificationsChange: (next: RectifyNotification[]) => void
  onOpenMobile: (siteId?: string) => void
}) {
  const [tab, setTab] = useState<AdminTab>('overview')
  const [theme, toggleTheme] = useTheme()
  const [statusFilter, setStatusFilter] = useState<'all' | SiteStatus>('all')
  const [query, setQuery] = useState('')
  const [statusTag, setStatusTag] = useState('')
  const [inspectSiteId, setInspectSiteId] = useState<string | null>(null)
  const [sortKey, setSortKey] = useState<SiteSortKey | null>(null)
  const [sortDir, setSortDir] = useState<SortDir>('none')
  const [seedBusy, setSeedBusy] = useState(false)
  const [manualEmpty, setManualEmpty] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DEMO_MANUAL_EMPTY_KEY) === '1'
    } catch {
      return false
    }
  })

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('item28.sidebar.collapsed') === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem('item28.sidebar.collapsed', collapsed ? '1' : '0')
    } catch {
      // ignore storage failure
    }
  }, [collapsed])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setCollapsed((v) => !v)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // 开箱预置 3 个已打卡示范点位（含真现场图与时间水印），告别首屏 0/8 冷场，并持久化落盘
  const rawDoneCount = useMemo(() => summarize(sites, records).done, [sites, records])
  const effectiveRecords = useMemo(() => {
    if (manualEmpty || rawDoneCount >= 3 || sites.length === 0) return records
    return [...records, ...buildFallbackPresetRecords(sites, records)]
  }, [records, sites, manualEmpty, rawDoneCount])

  useEffect(() => {
    if (manualEmpty || sites.length === 0 || rawDoneCount >= 3) return
    let cancelled = false
    void ensurePresetDemoCheckins(sites, records).then((res) => {
      if (cancelled || !res) return
      onRecordsChange(res.records)
      if (res.notifications) onNotificationsChange(res.notifications)
    })
    return () => {
      cancelled = true
    }
  }, [manualEmpty, sites, rawDoneCount, records, onRecordsChange, onNotificationsChange])

  const [createOpen, setCreateOpen] = useState(false)
  const [newId, setNewId] = useState('')
  const [newName, setNewName] = useState('')
  const [newZone, setNewZone] = useState('A 厅入口')
  const [newWorker, setNewWorker] = useState('陈师傅')
  const [newChecks, setNewChecks] = useState('主结构, 画面平整, 电源安全')
  const [newRef, setNewRef] = useState('/references/backdrop.svg')
  const [newRefDataUrl, setNewRefDataUrl] = useState('')
  const [saving, setSaving] = useState(false)

  const latest = useMemo(() => latestBySite(effectiveRecords), [effectiveRecords])
  const summary = useMemo(() => summarize(sites, effectiveRecords), [sites, effectiveRecords])
  const openNotifications = useMemo(
    () => [...notifications].filter((n) => n.status === 'sent').sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [notifications]
  )
  const recentNotifications = useMemo(
    () => [...notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8),
    [notifications]
  )

  const [crew,setCrew]=useState('')
  const people=[...new Set(sites.map(s=>s.worker))]
  const slots=[...new Set(sites.map(s=>s.due||'待排期'))].sort((a,b)=>a.localeCompare(b,'zh',{numeric:true}))
  const avatar=(worker:string)=>['王师傅','陈师傅','李师傅','周师傅','赵师傅'].indexOf(worker)
  const toggleSort = (colKey: SiteSortKey) => {
    if (sortKey !== colKey) {
      setSortKey(colKey)
      setSortDir('asc')
      return
    }
    if (sortDir === 'none') {
      setSortDir('asc')
    } else if (sortDir === 'asc') {
      setSortDir('desc')
    } else {
      setSortKey(null)
      setSortDir('none')
    }
  }

  const visibleSites = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered: { site: Site; origIdx: number; rec: CheckRecord | undefined; st: SiteStatus }[] = []
    sites.forEach((site, origIdx) => {
      const rec = latest.get(site.id)
      const st = rec?.status || 'pending'
      if (tab === 'review' && st !== 'missing' && st !== 'mismatch') return
      if (statusFilter !== 'all' && st !== statusFilter) return
      if (q && !`${site.id}${site.name}${site.zone}${site.worker}`.toLowerCase().includes(q)) return
      filtered.push({ site, origIdx, rec, st })
    })

    if (!sortKey || sortDir === 'none') {
      return filtered.map((x) => x.site)
    }

    const dirMul = sortDir === 'asc' ? 1 : -1
    const sorted = [...filtered].sort((a, b) => {
      let cmp = 0
      if (sortKey === 'id') {
        cmp = a.site.id.localeCompare(b.site.id, 'zh-CN', { numeric: true })
      } else if (sortKey === 'name') {
        cmp = a.site.name.localeCompare(b.site.name, 'zh-CN', { numeric: true })
      } else if (sortKey === 'zone') {
        cmp = a.site.zone.localeCompare(b.site.zone, 'zh-CN', { numeric: true })
      } else if (sortKey === 'checks') {
        cmp =
          a.site.checks.length - b.site.checks.length ||
          a.site.checks.join('、').localeCompare(b.site.checks.join('、'), 'zh-CN', { numeric: true })
      } else if (sortKey === 'score') {
        const sa = typeof a.rec?.score === 'number' ? a.rec.score : -1
        const sb = typeof b.rec?.score === 'number' ? b.rec.score : -1
        cmp = sa - sb
      } else if (sortKey === 'status') {
        cmp = STATUS_RANK[a.st] - STATUS_RANK[b.st]
      } else if (sortKey === 'time') {
        cmp = formatRecordTime(a.rec).localeCompare(formatRecordTime(b.rec), 'zh-CN', { numeric: true })
      }
      if (cmp !== 0) return cmp * dirMul
      return a.origIdx - b.origIdx
    })

    return sorted.map((x) => x.site)
  }, [sites, latest, tab, statusFilter, query, sortKey, sortDir])

  const zoneBars = useMemo(() => {
    const map = new Map<string, { zone: string; total: number; done: number; issue: number }>()
    for (const site of sites) {
      const cur = map.get(site.zone) || { zone: site.zone, total: 0, done: 0, issue: 0 }
      cur.total += 1
      const st = latest.get(site.id)?.status
      if (st === 'done') cur.done += 1
      if (st === 'missing' || st === 'mismatch') cur.issue += 1
      map.set(site.zone, cur)
    }
    return [...map.values()]
  }, [sites, latest])

  const recentRecords = useMemo(
    () => [...effectiveRecords].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    [effectiveRecords]
  )

  const handleResetOrLoadPreset = async () => {
    if (seedBusy) return
    setSeedBusy(true)
    try {
      if (summary.done > 0 || effectiveRecords.length > 0) {
        try {
          localStorage.setItem(DEMO_MANUAL_EMPTY_KEY, '1')
        } catch {
          // ignore
        }
        setManualEmpty(true)
        const baseSites = sites.length > 0 ? sites.filter((s) => !s.id.startsWith('Z-')) : templateSites.slice(0, 8)
        for (const s of sites) {
          await fetch(`/api/sites/${encodeURIComponent(s.id)}`, { method: 'DELETE' })
        }
        const batchRes = await fetch('/api/sites/batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sites: baseSites.length ? baseSites : templateSites.slice(0, 8) }),
        })
        const batchData = await batchRes.json()
        const cleanSites = Array.isArray(batchData.sites) ? batchData.sites : templateSites.slice(0, 8)
        onSitesChange(cleanSites)
        onRecordsChange([])
        onNotificationsChange([])
        setInspectSiteId(null)
        setStatusTag('已重置为待打卡初始态（可随时点击「载入示例」或继续打卡）')
      } else {
        try {
          localStorage.removeItem(DEMO_MANUAL_EMPTY_KEY)
        } catch {
          // ignore
        }
        setManualEmpty(false)
        let activeSites = sites
        if (activeSites.length === 0) {
          const batchRes = await fetch('/api/sites/batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sites: templateSites.slice(0, 8) }),
          })
          const batchData = await batchRes.json()
          activeSites = Array.isArray(batchData.sites) ? batchData.sites : templateSites.slice(0, 8)
          onSitesChange(activeSites)
        }
        const seeded = await ensurePresetDemoCheckins(activeSites, [])
        if (seeded) {
          onRecordsChange(seeded.records)
          if (seeded.notifications) onNotificationsChange(seeded.notifications)
        }
        setStatusTag('已载入 3 个示例打卡记录（含现场实拍与时间水印）')
      }
    } finally {
      setSeedBusy(false)
    }
  }

  const handleDispatchNotification = async (mode: 'urge_pending' | 'rectify_issues' | 'all_open', siteId?: string) => {
    const res = await fetch('/api/notifications/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, siteId }),
    })
    const data = await res.json()
    if (res.ok) {
      onNotificationsChange(data.notifications)
      setStatusTag(
        data.dispatchedCount > 0
          ? `已联动派发 ${data.dispatchedCount} 条${mode === 'urge_pending' ? '未完成催办' : '异常整改'}通知`
          : '当前无对应待催办/待整改工序'
      )
    }
  }

  const handleCreateSite = async () => {
    if (!newId.trim() || !newName.trim() || saving) return
    setSaving(true)
    try {
      const res = await fetch('/api/sites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newId.trim(),
          name: newName.trim(),
          zone: newZone.trim() || '主会场',
          worker: newWorker.trim() || '现场师傅',
          checks: newChecks.split(/[,，、]/).map((s) => s.trim()).filter(Boolean),
          reference: newRef,
          referenceDataUrl: newRefDataUrl || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '创建失败')
      onSitesChange(data.sites)
      setCreateOpen(false)
      setNewId('')
      setNewName('')
      setNewRefDataUrl('')
      setStatusTag(`已添加 ${data.site.id}`)
    } catch (err) {
      setStatusTag((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const handleImportTemplateSites = async () => {
    const res = await fetch('/api/sites/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sites: templateSites.slice(0, 8) }),
    })
    const data = await res.json()
    if (res.ok) {
      onSitesChange(data.sites)
      setStatusTag(`已填入 ${data.sites.length} 个点位`)
    }
  }

  const handleDeleteSite = async (siteId: string) => {
    const res = await fetch(`/api/sites/${encodeURIComponent(siteId)}`, { method: 'DELETE' })
    const data = await res.json()
    if (res.ok) {
      onSitesChange(data.sites)
      onRecordsChange(data.records)
      if (data.notifications) onNotificationsChange(data.notifications)
      if (inspectSiteId === siteId) setInspectSiteId(null)
      setStatusTag(`已删除 ${siteId}`)
    }
  }

  const handleReviewStatus = async (rec: CheckRecord, nextStatus: 'done' | 'missing' | 'mismatch') => {
    const targetId = rec.id || rec.siteId
    const res = await fetch(`/api/checkins/${encodeURIComponent(targetId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    })
    const data = await res.json()
    if (res.ok) {
      onRecordsChange(data.records)
      if (data.notifications) onNotificationsChange(data.notifications)
      setStatusTag(nextStatus === 'done' ? '复核通过（关联整改单已处理）' : '已退回并派发整改通知')
    }
  }

  const handleCopySummary = async () => {
    const text = `蜂鸟现场搭建验收台账：${summary.done}/${summary.total} 已完成（${summary.percent}%），${summary.missing} 缺项，${summary.mismatch} 不符，${summary.pending} 待打卡；待处理整改通知 ${openNotifications.length} 条。照片仅项目团队成员可见。`
    try {
      await navigator.clipboard.writeText(text)
      setStatusTag('进度与整改摘要已复制')
    } catch {
      setStatusTag('复制失败')
    }
  }

  const handleRefFile = (file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setNewRefDataUrl(String(reader.result || ''))
    reader.readAsDataURL(file)
  }

  const inspectSite = inspectSiteId ? sites.find((s) => s.id === inspectSiteId) || null : null
  const inspectRec = inspectSite ? latest.get(inspectSite.id) || null : null

  return (
    <div className="admin-shell">
      <aside className={`admin-side ${collapsed ? 'is-collapsed' : ''}`} data-collapsed={collapsed ? 'true' : 'false'} aria-label="后台导航">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">
            <MapPin size={15} />
          </span>
          <div className="brand-text">
            <b>蜂鸟现场</b>
            <small>搭建验收看板</small>
          </div>
          <button
            type="button"
            className="side-collapse-btn sb-collapse"
            aria-label={collapsed ? '展开侧栏 (⌘B)' : '收起侧栏 (⌘B)'}
            title={collapsed ? '展开侧栏 (⌘B)' : '收起侧栏 (⌘B)'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? <ChevronsRight size={14} /> : <ChevronsLeft size={14} />}
          </button>
        </div>

        <div className="side-group">项目管理</div>
        <button
          type="button"
          className={`side-item ${tab === 'overview' ? 'active' : ''}`}
          title="进度总览"
          onClick={() => {
            setTab('overview')
            setStatusFilter('all')
          }}
        >
          <span className="side-ico" aria-hidden="true">
            <Grid size={15} className="ico-brand" />
          </span>
          <span className="side-label">进度总览</span>
        </button>
        <button
          type="button"
          className={`side-item ${tab === 'tasks' ? 'active' : ''}`}
          title="点位清单"
          onClick={() => {
            setTab('tasks')
            setStatusFilter('all')
          }}
        >
          <span className="side-ico" aria-hidden="true">
            <Clipboard size={15} className="ico-muted" />
          </span>
          <span className="side-label">点位清单</span>
          <span className="side-badge">{sites.length}</span>
        </button>
        <button
          type="button"
          className={`side-item ${tab === 'review' ? 'active' : ''}`}
          title="异常与整改联动"
          onClick={() => {
            setTab('review')
            setStatusFilter('all')
          }}
        >
          <span className="side-ico" aria-hidden="true">
            <TriangleAlert size={15} className="ico-danger" />
          </span>
          <span className="side-label">异常与整改联动</span>
          <span className={`side-badge ${summary.missing + summary.mismatch > 0 ? 'warn' : ''}`}>
            {summary.missing + summary.mismatch}
          </span>
        </button>

        <div className="side-group">现场协作与台账</div>
        <button type="button" className="side-item" title="手机打卡视图" onClick={() => onOpenMobile()}>
          <span className="side-ico" aria-hidden="true">
            <Camera size={15} className="ico-brand" />
          </span>
          <span className="side-label">手机打卡视图</span>
        </button>
        <button type="button" className="side-item" title="新建点位" onClick={() => setCreateOpen(true)}>
          <span className="side-ico" aria-hidden="true">
            <FilePlus size={15} className="ico-ok" />
          </span>
          <span className="side-label">新建点位</span>
        </button>
        <a className="side-item" href="/api/ledger.csv" download="site-acceptance-ledger.csv" title="导出验收台账 CSV">
          <span className="side-ico" aria-hidden="true">
            <Download size={15} className="ico-muted" />
          </span>
          <span className="side-label">导出验收台账 CSV</span>
        </a>
        <a className="side-item" href="/api/ledger.html" target="_blank" rel="noreferrer" title="打印验收台账单">
          <span className="side-ico" aria-hidden="true">
            <Clipboard size={15} className="ico-muted" />
          </span>
          <span className="side-label">打印验收台账单</span>
        </a>

        <div className="side-foot" title="蜂鸟创意 · 项目组（仅项目团队成员可见）">
          <span className="foot-ico">
            <ShieldCheck size={15} className="ico-brand" />
          </span>
          <div className="side-foot-text">
            <b>蜂鸟创意 · 项目组</b>
            <small>仅项目团队成员可见</small>
          </div>
        </div>
      </aside>

      {/* Main White Dashboard — 单行清爽顶栏，零重复侧栏导航 */}
      <main className="admin-main">
        <header className="admin-top">
          <div className="admin-top-left">
            <h1 className="top-page-title">{TAB_TITLES[tab]}</h1>
            <span className="privacy-pill">
              <ShieldCheck size={12} className="ico-ok" />
              项目资料 · 仅团队成员可见
            </span>
          </div>

          <div className="top-actions">
            {statusTag && <span className="top-status">{statusTag}</span>}
            <div className="top-search">
              <Search size={13} className="ico-muted" />
              <input
                type="text"
                aria-label="全局搜索点位"
                placeholder="搜索编号、区域或师傅…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <button type="button" className="ghost-btn" onClick={() => void handleDispatchNotification('urge_pending')}>
              <Clock size={13} />
              <span>催办未完成</span>
            </button>
            <button type="button" className="ghost-btn" onClick={() => void handleDispatchNotification('rectify_issues')}>
              <TriangleAlert size={13} />
              <span>派异常整改</span>
            </button>
            <button type="button" className="ghost-btn" onClick={handleCopySummary}>
              <Copy size={13} />
              <span>发负责人</span>
            </button>
            <button
              type="button"
              className="ghost-btn"
              disabled={seedBusy}
              onClick={() => void handleResetOrLoadPreset()}
            >
              <span>{summary.done > 0 || effectiveRecords.length > 0 ? '重置进度' : '载入示例'}</span>
            </button>
            <button
              type="button"
              className="ghost-btn theme-toggle-btn"
              aria-label={theme === 'dark' ? '切换浅色主题' : '切换深色主题'}
              title={theme === 'dark' ? '切换浅色主题' : '切换深色主题'}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>
          </div>
        </header>

        <div className="admin-content">
          <div style={{display:'flex',gap:3,height:7,borderRadius:5,overflow:'hidden',marginBottom:12}} aria-label="现场验收分布">
            {([['done',summary.done,'#209579','已验收'],['pending',summary.pending,'#a1afbf','待打卡'],['missing',summary.missing,'#d99a39','缺项'],['mismatch',summary.mismatch,'#d76a61','不符']] as const).map(([key,n,color,label])=>n>0?<span key={key} style={{flex:n,background:color}} title={label+' '+n+' / '+summary.total}/>:null)}
          </div>
          <section className="kpi-grid" aria-label="进度指标">
            <button
              type="button"
              className="kpi-card"
              onClick={() => {
                setTab('tasks')
                setStatusFilter('done')
              }}
            >
              <div className="kpi-top">
                <span>已完成</span>
                <CircleCheck size={15} className="ico-ok" />
              </div>
              <div className="kpi-val">
                {summary.done}
                <small>/{summary.total}</small>
              </div>
              <div className="kpi-sub ok">完成率 {summary.percent}%</div>
            </button>

            <button
              type="button"
              className="kpi-card"
              onClick={() => {
                setTab('tasks')
                setStatusFilter('pending')
              }}
            >
              <div className="kpi-top">
                <span>未完成待打卡</span>
                <Clock size={15} className="ico-muted" />
              </div>
              <div className="kpi-val">{summary.pending}</div>
              <div className="kpi-sub">支持一键联动催办</div>
            </button>

            <button
              type="button"
              className="kpi-card"
              onClick={() => {
                setTab('tasks')
                setStatusFilter('missing')
              }}
            >
              <div className="kpi-top">
                <span>缺项待补</span>
                <TriangleAlert size={15} className="ico-warn" />
              </div>
              <div className="kpi-val num-warn">{summary.missing}</div>
              <div className="kpi-sub warn">自动派发补齐单</div>
            </button>

            <button
              type="button"
              className="kpi-card"
              onClick={() => {
                setTab('tasks')
                setStatusFilter('mismatch')
              }}
            >
              <div className="kpi-top">
                <span>与效果图不符</span>
                <TriangleAlert size={15} className="ico-danger" />
              </div>
              <div className="kpi-val num-danger">{summary.mismatch}</div>
              <div className="kpi-sub danger">自动触发整改联动</div>
            </button>
          </section>

          {tab==='overview' && sites.length>0 && <section className="card crew-board">
            <div className="card-head"><h2>施工时间线</h2><div className="crew-controls"><button className="stamp" onClick={()=>setCrew('')} aria-pressed={!crew}>全部人员 · {people.length}</button><select aria-label="按施工人员筛选" value={crew} onChange={e=>setCrew(e.target.value)}><option value="">所有师傅</option>{people.map(w=><option key={w}>{w}</option>)}</select></div></div>
            <div className="crew-scroll"><div className="crew-grid" style={{gridTemplateColumns:'148px repeat('+slots.length+',minmax(118px,1fr))'}}>
            <strong>负责人 · 进度</strong>{slots.map(t=><time key={t}>{t}</time>)}
            {people.filter(w=>!crew||w===crew).map(worker=>{
              const jobs=sites.filter(s=>s.worker===worker),count=jobs.filter(s=>latest.get(s.id)?.status==='done').length
              return <div className="crew-line" key={worker}><button type="button" className="crew-name" onClick={()=>setCrew(crew?'':worker)}>{avatar(worker)>=0?<img src={'/w'+avatar(worker)+'.jpg'} alt=""/>:<Clock size={20}/>}<b>{worker}</b><small>{count}/{jobs.length}</small></button>
                {slots.map(t=><div className="crew-cell" key={t}>{jobs.filter(s=>(s.due||'待排期')===t).map(site=>{
                  const rec=latest.get(site.id),status=rec?.status||'pending'
                  return <button type="button" key={site.id} className={'crew-task '+status} title={site.zone+' · '+site.name+' · '+t} onClick={()=>{if(rec)setInspectSiteId(site.id);else{setStatusFilter('all');setQuery(site.id);setTab('tasks')}}}><span>{site.name}</span><small>{site.id} · {{done:'已验收',missing:'缺项',mismatch:'待整改',pending:'待打卡'}[status]}</small></button>
                })}</div>)}
              </div>
            })}</div></div>
          </section>}
          {tab === 'overview' && (
            <section className="overview-grid">
              <div className="card">
                <div className="card-head">
                  <h2>区域验收分布</h2>
                  <span className="card-meta">总完成率 {summary.percent}%</span>
                </div>
                {zoneBars.length > 0 ? (
                  <div className="bar-chart" aria-label="区域验收柱状图">
                    {zoneBars.map((z) => {
                      const donePct = Math.round((z.done / Math.max(1, z.total)) * 100)
                      const hasIssue = z.issue > 0
                      return (
                        <button key={z.zone} type="button" className="bar-col" style={{background:'transparent',border:0,color:'inherit',cursor:'pointer',padding:0}} aria-label={z.zone+'：已验收 '+z.done+'/'+z.total+'，查看任务'} onClick={()=>{setQuery(z.zone);setStatusFilter('all');setTab('tasks')}}>
                          <div
                            className={`bar-stack ${hasIssue && z.done === 0 ? 'has-issue-only' : ''}`}
                            title={`${z.zone}：已完成 ${z.done}/${z.total}（${donePct}%）${hasIssue ? `，异常待整改 ${z.issue}` : ''}`}
                          >
                            {z.done > 0 && <div className="bar-seg done" style={{ height: `${donePct}%` }} />}
                            {hasIssue && <div className="bar-issue-marker" />}
                          </div>
                          <span className={`bar-num ${hasIssue && z.done === 0 ? 'num-danger' : ''}`}>
                            {z.done}/{z.total}
                          </span>
                          <span className="bar-label">{z.zone}</span>
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div className="chart-empty">
                    <Clipboard size={18} className="ico-muted" />
                    <span>暂无点位数据</span>
                  </div>
                )}
              </div>

              <div className="card">
                <div className="card-head">
                  <h2>最近打卡与整改联动通知</h2>
                  <span className="card-meta">
                    打卡 {effectiveRecords.length} · 通知 {notifications.length}
                  </span>
                </div>
                {recentNotifications.length > 0 || recentRecords.length > 0 ? (
                  <div className="recent-list">
                    {recentNotifications.slice(0, 2).map((nf) => (
                      <div key={nf.id} className={`notif-row ${nf.status}`}>
                        <TriangleAlert size={14} className={nf.status === 'resolved' ? 'ico-ok' : 'ico-warn'} />
                        <div className="recent-copy">
                          <b>{nf.message}</b>
                          <small>
                            责任人：{nf.worker} · {new Date(nf.createdAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })}
                          </small>
                        </div>
                        <span className={`pill ${nf.status === 'resolved' ? 'done' : 'missing'}`}>
                          {nf.status === 'resolved' ? '已处理' : '已通知'}
                        </span>
                      </div>
                    ))}
                    {recentRecords.slice(0, 4).map((rec, idx) => {
                      const site = sites.find((s) => s.id === rec.siteId)
                      return (
                        <button
                          key={rec.id || `${rec.siteId}-${idx}`}
                          type="button"
                          className="recent-row"
                          onClick={() => setInspectSiteId(rec.siteId)}
                        >
                          <img src={rec.photo || site?.reference || '/references/backdrop.svg'} alt="" />
                          <div className="recent-copy">
                            <b>
                              {rec.siteId} · {site?.name || rec.siteId}
                            </b>
                            <small>
                              匹配 {rec.score ?? 100}% · 水印 {rec.watermarkTime || new Date(rec.createdAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })}
                            </small>
                          </div>
                          <StatusPill status={rec.status} />
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div className="chart-empty">
                    <Camera size={18} className="ico-muted" />
                    <span>等待师傅上传打卡或点击上方「催办未完成」</span>
                  </div>
                )}
              </div>
            </section>
          )}

          {tab === 'review' && (
            <section className="card notif-ledger-card">
              <div className="card-head">
                <h2>未完成催办与异常整改通知记录</h2>
                <div className="row-actions">
                  <button type="button" className="ghost-btn" onClick={() => void handleDispatchNotification('urge_pending')}>
                    一键催办全部未完成 ({summary.pending})
                  </button>
                  <button type="button" className="stamp" onClick={() => void handleDispatchNotification('rectify_issues')}>
                    <span>一键派发异常整改单 ({summary.missing + summary.mismatch})</span>
                  </button>
                </div>
              </div>
              {recentNotifications.length > 0 ? (
                <div className="recent-list">
                  {recentNotifications.map((nf) => (
                    <div key={nf.id} className={`notif-row ${nf.status}`}>
                      <TriangleAlert size={14} className={nf.status === 'resolved' ? 'ico-ok' : 'ico-danger'} />
                      <div className="recent-copy">
                        <b>{nf.message}</b>
                        <small>
                          通知时间：{new Date(nf.createdAt).toLocaleString('zh-CN', { hour12: false })}
                          {nf.resolvedAt ? ` · 处理时间：${new Date(nf.resolvedAt).toLocaleString('zh-CN', { hour12: false })}` : ''}
                        </small>
                      </div>
                      <span className={`pill ${nf.status === 'resolved' ? 'done' : 'mismatch'}`}>
                        {nf.status === 'resolved' ? '整改已完成' : '整改进行中'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="chart-empty">
                  <CircleCheck size={18} className="ico-ok" />
                  <span>暂无异常整改通知记录</span>
                </div>
              )}
            </section>
          )}

          <section className="card table-card">
            <div className="table-toolbar">
              <h2>点位验收台账明细</h2>
              <div className="toolbar-controls">
                <DropMenu
                  label="按状态筛选"
                  value={statusFilter}
                  options={STATUS_OPTIONS}
                  onChange={(v) => setStatusFilter(v as 'all' | SiteStatus)}
                />
                {sites.length === 0 && (
                  <button type="button" className="ghost-btn" onClick={() => void handleImportTemplateSites()}>
                    填入示例点位
                  </button>
                )}
              </div>
            </div>

            {visibleSites.length > 0 ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <SortableTh label="点位编号" colKey="id" activeKey={sortKey} dir={sortDir} onToggle={toggleSort} />
                      <SortableTh label="名称" colKey="name" activeKey={sortKey} dir={sortDir} onToggle={toggleSort} />
                      <SortableTh label="区域" colKey="zone" activeKey={sortKey} dir={sortDir} onToggle={toggleSort} />
                      <SortableTh label="验收项" colKey="checks" activeKey={sortKey} dir={sortDir} onToggle={toggleSort} />
                      <SortableTh label="图像匹配度" colKey="score" activeKey={sortKey} dir={sortDir} onToggle={toggleSort} />
                      <SortableTh label="状态" colKey="status" activeKey={sortKey} dir={sortDir} onToggle={toggleSort} />
                      <SortableTh label="打卡时间" colKey="time" activeKey={sortKey} dir={sortDir} onToggle={toggleSort} />
                      <th className="align-right">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleSites.map((site) => {
                      const rec = latest.get(site.id)
                      const status = rec?.status || 'pending'
                      const score = rec?.score
                      return (
                        <tr key={site.id}>
                          <td className="tabular">
                            <div className="cell-site-code">
                              <img src={rec?.photo || site.reference} alt={site.name} />
                              <b>{site.id}</b>
                            </div>
                          </td>
                          <td>
                            <div className="cell-site-name">
                              <b>{site.name}</b>
                              <small>{site.worker} · 节点 {site.due}</small>
                            </div>
                          </td>
                          <td>{site.zone}</td>
                          <td>
                            <div className="check-tags">
                              {site.checks.map((c) => (
                                <span
                                  key={c}
                                  className={`check-tag ${rec?.missingChecks?.includes(c) ? 'missed' : ''}`}
                                >
                                  {c}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td>
                            {typeof score === 'number' ? (
                              <div className="score-bar-wrap">
                                <div className="score-track">
                                  <div
                                    className={`score-fill ${status}`}
                                    style={{ width: `${Math.max(4, score)}%` }}
                                  />
                                </div>
                                <span>{score}%</span>
                              </div>
                            ) : (
                              <span className="muted">—</span>
                            )}
                          </td>
                          <td>
                            <StatusPill status={status} />
                          </td>
                          <td className="tabular">{rec ? formatRecordTime(rec) : '—'}</td>
                          <td className="align-right">
                            <div className="row-actions">
                              {rec && (
                                <button
                                  type="button"
                                  className="link-btn"
                                  onClick={() => setInspectSiteId(site.id)}
                                >
                                  对比
                                </button>
                              )}
                              {status !== 'done' && (
                                <button
                                  type="button"
                                  className="link-btn"
                                  onClick={() =>
                                    void handleDispatchNotification(
                                      status === 'pending' ? 'urge_pending' : 'rectify_issues',
                                      site.id
                                    )
                                  }
                                >
                                  {status === 'pending' ? '催办' : '派整改'}
                                </button>
                              )}
                              <button
                                type="button"
                                className="link-btn brand"
                                onClick={() => onOpenMobile(site.id)}
                              >
                                打卡
                              </button>
                              <button
                                type="button"
                                className="icon-del"
                                aria-label={`删除 ${site.id}`}
                                onClick={() => void handleDeleteSite(site.id)}
                              >
                                <Trash size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="table-empty">
                <Clipboard size={22} className="ico-muted" />
                <b>暂无匹配点位</b>
                <div className="empty-actions">
                  {(query || statusFilter !== 'all' || tab === 'review') && (
                    <button
                      type="button"
                      className="ghost-btn"
                      onClick={() => {
                        setQuery('')
                        setStatusFilter('all')
                        setTab('tasks')
                      }}
                    >
                      清空筛选条件
                    </button>
                  )}
                  {sites.length === 0 && (
                    <button type="button" className="stamp" onClick={() => void handleImportTemplateSites()}>
                      <span>填入示例点位</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      {inspectSite && inspectRec && (
        <div className="modal-backdrop" onClick={() => setInspectSiteId(null)}>
          <div className="modal-card wide" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="现场图与效果图比对">
            <div className="modal-head">
              <div>
                <b>
                  {inspectSite.id} · {inspectSite.name}
                </b>
                <StatusPill status={inspectRec.status} />
              </div>
              <button type="button" className="icon-close" aria-label="关闭" onClick={() => setInspectSiteId(null)}>
                <CircleX size={16} />
              </button>
            </div>

            <div className="compare-triple">
              <figure>
                <figcaption>效果图</figcaption>
                <img src={inspectSite.reference} alt="点位效果图" />
              </figure>
              <figure>
                <figcaption>带时间水印实拍</figcaption>
                <img src={inspectRec.photo || inspectSite.reference} alt="现场打卡照片" />
              </figure>
              <figure>
                <figcaption>差异热区 · 匹配 {inspectRec.score ?? 0}%</figcaption>
                <img src={inspectRec.diffOverlay || inspectRec.photo || inspectSite.reference} alt="图像差异热区" />
              </figure>
            </div>

            {inspectRec.missingChecks && inspectRec.missingChecks.length > 0 && (
              <div className="inspect-missing">
                <TriangleAlert size={13} className="ico-warn" />
                <span>缺项：{inspectRec.missingChecks.join('、')}</span>
              </div>
            )}

            <div className="modal-foot">
              <span className="muted">
                {inspectRec.watermarkTime ? `照片水印：${inspectRec.watermarkTime} · ` : ''}
                {inspectRec.note || '现场验收照片'}
              </span>
              <div className="modal-actions">
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => void handleReviewStatus(inspectRec, 'missing')}
                >
                  退回补缺项
                </button>
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => void handleReviewStatus(inspectRec, 'mismatch')}
                >
                  退回整改
                </button>
                <button
                  type="button"
                  className="stamp"
                  onClick={() => void handleReviewStatus(inspectRec, 'done')}
                >
                  <CircleCheck size={13} />
                  <span>复核通过</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {createOpen && (
        <div className="modal-backdrop" onClick={() => setCreateOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="新建施工点位">
            <div className="modal-head">
              <b>新建施工点位</b>
              <button type="button" className="icon-close" aria-label="关闭" onClick={() => setCreateOpen(false)}>
                <CircleX size={16} />
              </button>
            </div>

            <div className="form-grid">
              <label>
                <span>点位编号</span>
                <input type="text" placeholder="如 A-05" value={newId} onChange={(e) => setNewId(e.target.value)} />
              </label>
              <label>
                <span>工序/点位名称</span>
                <input
                  type="text"
                  placeholder="如 主入口背板"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </label>
              <label>
                <span>所属区域</span>
                <input type="text" value={newZone} onChange={(e) => setNewZone(e.target.value)} />
              </label>
              <label>
                <span>负责师傅</span>
                <input type="text" value={newWorker} onChange={(e) => setNewWorker(e.target.value)} />
              </label>
            </div>

            <label className="form-full">
              <span>验收清单（逗号分隔）</span>
              <input type="text" value={newChecks} onChange={(e) => setNewChecks(e.target.value)} />
            </label>

            <div className="ref-picker-row">
              <DropMenu label="选择效果图" value={newRef} options={REF_PRESETS} onChange={setNewRef} />
              <label className="upload-chip">
                <Camera size={13} />
                <span>{newRefDataUrl ? '已选自定义效果图' : '上传效果图'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleRefFile(e.target.files?.[0])}
                />
              </label>
            </div>

            <div className="modal-foot">
              <span className="muted">仅项目团队成员可见</span>
              <div className="modal-actions">
                <button type="button" className="ghost-btn" onClick={() => setCreateOpen(false)}>
                  取消
                </button>
                <button
                  type="button"
                  className="stamp"
                  disabled={!newId.trim() || !newName.trim() || saving}
                  onClick={() => void handleCreateSite()}
                >
                  <span>{saving ? '保存中…' : '保存点位'}</span>
                  <ArrowRight size={12} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
