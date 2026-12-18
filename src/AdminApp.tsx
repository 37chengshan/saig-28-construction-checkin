import { useId, useMemo, useState } from 'react'
import {
  ArrowRight,
  Camera,
  ChevronDown,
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
import { latestBySite, summarize, type CheckRecord } from './lib/progress.mjs'

type AdminTab = 'overview' | 'tasks' | 'review'

const STATUS_OPTIONS: { value: 'all' | SiteStatus; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'pending', label: '待打卡' },
  { value: 'done', label: '已完成' },
  { value: 'missing', label: '缺项' },
  { value: 'mismatch', label: '不符' },
]

const REF_PRESETS = [
  { value: '/references/backdrop.svg', label: '入口背板图' },
  { value: '/references/desk.svg', label: '桌牌导视图' },
  { value: '/references/screen.svg', label: '大屏展架图' },
  { value: '/references/booth.svg', label: '市集展位图' },
  { value: '/references/light.svg', label: '灯光吊点图' },
  { value: '/references/wall.svg', label: '主题墙面图' },
]

function StatusPill({ status }: { status: SiteStatus }) {
  const label = status === 'done' ? '已完成' : status === 'missing' ? '缺项' : status === 'mismatch' ? '不符' : '待打卡'
  return (
    <span className={`pill ${status}`}>
      {status === 'done' ? <CircleCheck size={11} /> : status === 'pending' ? <Clock size={11} /> : <TriangleAlert size={11} />}
      <span>{label}</span>
    </span>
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
  onSitesChange,
  onRecordsChange,
  onOpenMobile,
}: {
  sites: Site[]
  records: CheckRecord[]
  onSitesChange: (next: Site[]) => void
  onRecordsChange: (next: CheckRecord[]) => void
  onOpenMobile: (siteId?: string) => void
}) {
  const [tab, setTab] = useState<AdminTab>('overview')
  const [statusFilter, setStatusFilter] = useState<'all' | SiteStatus>('all')
  const [query, setQuery] = useState('')
  const [statusTag, setStatusTag] = useState('')
  const [inspectSiteId, setInspectSiteId] = useState<string | null>(null)

  // New Site Modal State
  const [createOpen, setCreateOpen] = useState(false)
  const [newId, setNewId] = useState('')
  const [newName, setNewName] = useState('')
  const [newZone, setNewZone] = useState('A 厅入口')
  const [newWorker, setNewWorker] = useState('陈师傅')
  const [newChecks, setNewChecks] = useState('主结构, 画面平整, 电源安全')
  const [newRef, setNewRef] = useState('/references/backdrop.svg')
  const [newRefDataUrl, setNewRefDataUrl] = useState('')
  const [saving, setSaving] = useState(false)

  const latest = useMemo(() => latestBySite(records), [records])
  const summary = useMemo(() => summarize(sites, records), [sites, records])

  const visibleSites = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sites.filter((site) => {
      const st = latest.get(site.id)?.status || 'pending'
      if (tab === 'review' && st !== 'missing' && st !== 'mismatch') return false
      if (statusFilter !== 'all' && st !== statusFilter) return false
      if (q && !`${site.id}${site.name}${site.zone}${site.worker}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [sites, latest, tab, statusFilter, query])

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
    () => [...records].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    [records]
  )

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
      body: JSON.stringify({ sites: templateSites.slice(0, 6) }),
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
      setStatusTag('复核已更新')
    }
  }

  const handleCopySummary = async () => {
    const text = `蜂鸟现场搭建进度：${summary.done}/${summary.total} 已完成（${summary.percent}%），${summary.missing} 缺项，${summary.mismatch} 不符，${summary.pending} 待打卡。照片仅限项目内部。`
    try {
      await navigator.clipboard.writeText(text)
      setStatusTag('进度已复制')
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
      {/* shadcn-admin Left Sidebar */}
      <aside className="admin-side" aria-label="后台导航">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">
            <MapPin size={15} />
          </span>
          <div className="brand-text">
            <b>蜂鸟现场</b>
            <small>搭建验收看板</small>
          </div>
        </div>

        <div className="side-group">项目管理</div>
        <button
          type="button"
          className={`side-item ${tab === 'overview' ? 'active' : ''}`}
          onClick={() => {
            setTab('overview')
            setStatusFilter('all')
          }}
        >
          <Grid size={15} className="ico-brand" />
          <span>进度总览</span>
        </button>
        <button
          type="button"
          className={`side-item ${tab === 'tasks' ? 'active' : ''}`}
          onClick={() => {
            setTab('tasks')
            setStatusFilter('all')
          }}
        >
          <Clipboard size={15} className="ico-muted" />
          <span>点位清单</span>
          <span className="side-badge">{sites.length}</span>
        </button>
        <button
          type="button"
          className={`side-item ${tab === 'review' ? 'active' : ''}`}
          onClick={() => {
            setTab('review')
            setStatusFilter('all')
          }}
        >
          <TriangleAlert size={15} className="ico-danger" />
          <span>异常复核</span>
          <span className={`side-badge ${summary.missing + summary.mismatch > 0 ? 'warn' : ''}`}>
            {summary.missing + summary.mismatch}
          </span>
        </button>

        <div className="side-group">现场协作</div>
        <button type="button" className="side-item" onClick={() => onOpenMobile()}>
          <Camera size={15} className="ico-brand" />
          <span>手机打卡端</span>
        </button>
        <button type="button" className="side-item" onClick={() => setCreateOpen(true)}>
          <FilePlus size={15} className="ico-ok" />
          <span>新建点位</span>
        </button>
        <a className="side-item" href="/api/export.csv" download="site-checkin-progress.csv">
          <Download size={15} className="ico-muted" />
          <span>导出进度 CSV</span>
        </a>

        <div className="side-foot">
          <span className="foot-ico">
            <ShieldCheck size={15} className="ico-brand" />
          </span>
          <div>
            <b>蜂鸟创意 · 项目组</b>
            <small>照片仅限项目内部</small>
          </div>
        </div>
      </aside>

      {/* Main White Dashboard */}
      <main className="admin-main">
        <header className="admin-top">
          <nav className="top-tabs" aria-label="主导航">
            <button type="button" className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>
              总览
            </button>
            <button type="button" className={tab === 'tasks' ? 'active' : ''} onClick={() => setTab('tasks')}>
              点位清单
            </button>
            <button type="button" className={tab === 'review' ? 'active' : ''} onClick={() => setTab('review')}>
              异常复核
            </button>
          </nav>

          <div className="top-actions">
            {statusTag && <span className="top-status">{statusTag}</span>}
            <div className="top-search">
              <Search size={13} className="ico-muted" />
              <input
                type="text"
                aria-label="全局搜索点位"
                placeholder="搜索编号或区域…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <button type="button" className="ghost-btn" onClick={handleCopySummary}>
              <Copy size={13} />
              <span>发负责人</span>
            </button>
            <button type="button" className="stamp" onClick={() => onOpenMobile()}>
              <Camera size={13} />
              <span>手机打卡</span>
              <ArrowRight size={12} />
            </button>
          </div>
        </header>

        <div className="admin-content">
          {/* Page Heading Bar */}
          <div className="page-head">
            <div className="page-head-left">
              <h1>搭建进度</h1>
              <span className="privacy-pill">
                <ShieldCheck size={12} className="ico-ok" />
                仅项目内部
              </span>
            </div>
            <div className="page-head-right">
              <button type="button" className="ghost-btn" onClick={() => setCreateOpen(true)}>
                <FilePlus size={13} />
                <span>新建点位</span>
              </button>
              <a className="stamp" href="/api/export.csv" download="site-checkin-progress.csv">
                <Download size={13} />
                <span>导出进度表</span>
              </a>
            </div>
          </div>

          {/* 4 shadcn-admin KPI Cards */}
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
                <span>待打卡</span>
                <Clock size={15} className="ico-muted" />
              </div>
              <div className="kpi-val">{summary.pending}</div>
              <div className="kpi-sub">未提交照片</div>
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
                <span>缺项</span>
                <TriangleAlert size={15} className="ico-warn" />
              </div>
              <div className="kpi-val num-warn">{summary.missing}</div>
              <div className="kpi-sub warn">待补物料</div>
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
              <div className="kpi-sub danger">需现场整改</div>
            </button>
          </section>

          {/* shadcn-admin 2-Column Overview Grid */}
          {tab === 'overview' && (
            <section className="overview-grid">
              <div className="card">
                <div className="card-head">
                  <h2>区域验收分布</h2>
                  <span className="card-meta">{summary.percent}%</span>
                </div>
                {zoneBars.length > 0 ? (
                  <div className="bar-chart" aria-label="区域验收柱状图">
                    {zoneBars.map((z) => {
                      const doneH = Math.round((z.done / Math.max(1, z.total)) * 132)
                      const issueH = Math.round((z.issue / Math.max(1, z.total)) * 132)
                      return (
                        <div key={z.zone} className="bar-col">
                          <div className="bar-stack" title={`${z.zone}：已完成 ${z.done}/${z.total}，异常 ${z.issue}`}>
                            {issueH > 0 && <div className="bar-seg issue" style={{ height: `${Math.max(8, issueH)}px` }} />}
                            <div className="bar-seg done" style={{ height: `${Math.max(6, doneH)}px` }} />
                          </div>
                          <span className="bar-num">{z.done}/{z.total}</span>
                          <span className="bar-label">{z.zone}</span>
                        </div>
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
                  <h2>最近现场打卡</h2>
                  <span className="card-meta">{records.length} 条</span>
                </div>
                {recentRecords.length > 0 ? (
                  <div className="recent-list">
                    {recentRecords.map((rec, idx) => {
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
                              匹配 {rec.score ?? 100}% · {new Date(rec.createdAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })}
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
                    <span>等待师傅上传打卡</span>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* shadcn-admin DataTable */}
          <section className="card table-card">
            <div className="table-toolbar">
              <h2>点位验收清单</h2>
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
                      <th>点位</th>
                      <th>区域</th>
                      <th>验收项</th>
                      <th>图像匹配度</th>
                      <th>状态</th>
                      <th>时间</th>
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
                          <td>
                            <div className="cell-site">
                              <img src={rec?.photo || site.reference} alt={site.name} />
                              <div>
                                <b>
                                  {site.id} · {site.name}
                                </b>
                                <small>{site.worker}</small>
                              </div>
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
                          <td className="tabular">
                            {rec
                              ? new Date(rec.createdAt).toLocaleTimeString('zh-CN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  hour12: false,
                                })
                              : '—'}
                          </td>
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
                <b>暂无点位</b>
                <div className="empty-actions">
                  <button type="button" className="stamp" onClick={() => setCreateOpen(true)}>
                    <FilePlus size={13} />
                    <span>新建点位</span>
                  </button>
                  <button type="button" className="ghost-btn" onClick={() => void handleImportTemplateSites()}>
                    填入示例点位
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Side-by-Side Photo & Diff Heatmap Inspector Modal */}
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
                <figcaption>现场实拍</figcaption>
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
              <span className="muted">{inspectRec.note || '项目内部验收照片'}</span>
              <div className="modal-actions">
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => void handleReviewStatus(inspectRec, 'missing')}
                >
                  标缺项
                </button>
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => void handleReviewStatus(inspectRec, 'mismatch')}
                >
                  标不符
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

      {/* Create New Site Modal */}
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
                <input type="text" placeholder="如 A-01" value={newId} onChange={(e) => setNewId(e.target.value)} />
              </label>
              <label>
                <span>点位名称</span>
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
              <span className="muted">照片仅限项目内部</span>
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
