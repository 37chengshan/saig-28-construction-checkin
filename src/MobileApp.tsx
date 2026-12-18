import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CircleCheck,
  CircleX,
  Clipboard,
  Clock,
  Download,
  Grid,
  MapPin,
  ShieldCheck,
  TriangleAlert,
} from 'kubai-icons-react'
import type { Site, SiteStatus } from './data/sites'
import { compareImages, type CompareResult } from './lib/imageCompare.mjs'
import { latestBySite, summarize, type CheckRecord } from './lib/progress.mjs'

type MobileStep = 'list' | 'photo' | 'confirm' | 'done'

export function MobileApp({
  sites,
  records,
  initialSiteId,
  onClearInitial,
  onSubmitted,
  onOpenAdmin,
}: {
  sites: Site[]
  records: CheckRecord[]
  initialSiteId: string | null
  onClearInitial: () => void
  onSubmitted: (nextRecords: CheckRecord[]) => void
  onOpenAdmin: () => void
}) {
  const [step, setStep] = useState<MobileStep>('list')
  const [filter, setFilter] = useState<'all' | SiteStatus>('all')
  const [activeSiteId, setActiveSiteId] = useState<string | null>(initialSiteId)
  const [photoDataUrl, setPhotoDataUrl] = useState('')
  const [compare, setCompare] = useState<CompareResult | null>(null)
  const [checkedItems, setCheckedItems] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement | null>(null)

  const latest = useMemo(() => latestBySite(records), [records])
  const summary = useMemo(() => summarize(sites, records), [sites, records])
  const activeSite = useMemo(
    () => (activeSiteId ? sites.find((s) => s.id === activeSiteId) || null : null),
    [sites, activeSiteId]
  )

  useEffect(() => {
    if (initialSiteId) {
      const hit = sites.find((s) => s.id === initialSiteId)
      if (hit) {
        setActiveSiteId(hit.id)
        setCheckedItems([...hit.checks])
        setPhotoDataUrl('')
        setCompare(null)
        setNote('')
        setError('')
        setStep('photo')
      }
      onClearInitial()
    }
  }, [initialSiteId, sites, onClearInitial])

  const visibleSites = useMemo(() => {
    if (filter === 'all') return sites
    return sites.filter((s) => (latest.get(s.id)?.status || 'pending') === filter)
  }, [sites, latest, filter])

  // Step 1: Select site -> Step 2 (photo)
  const handlePickSite = (site: Site) => {
    setActiveSiteId(site.id)
    setCheckedItems([...site.checks])
    setPhotoDataUrl('')
    setCompare(null)
    setNote('')
    setError('')
    setStep('photo')
  }

  // Step 2: Upload/Capture photo -> Auto real pixel+histogram comparison -> Step 3 (confirm)
  const handlePhotoSelect = async (file: File | undefined) => {
    if (!file || !activeSite) return
    setBusy(true)
    setError('')
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      const scale = Math.min(1, 960 / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
      const dataUrl = canvas.toDataURL('image/jpeg', 0.84)
      const result = await compareImages(activeSite.reference, dataUrl)
      setPhotoDataUrl(dataUrl)
      setCompare(result)
      setStep('confirm')
    } catch {
      setError('照片解析失败')
    } finally {
      URL.revokeObjectURL(url)
      setBusy(false)
    }
  }

  const toggleCheck = (item: string) => {
    setCheckedItems((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]))
  }

  // Step 3: Submit check-in -> Persist to backend & sync admin immediately
  const handleSubmit = async () => {
    if (!activeSite || !compare || busy) return
    setBusy(true)
    setError('')
    const missingChecks = activeSite.checks.filter((c) => !checkedItems.includes(c))
    const finalStatus: 'done' | 'missing' | 'mismatch' =
      compare.status === 'mismatch'
        ? 'mismatch'
        : missingChecks.length > 0 || compare.status === 'review'
          ? 'missing'
          : 'done'

    try {
      const res = await fetch('/api/checkins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteId: activeSite.id,
          status: finalStatus,
          score: compare.score,
          changedRatio: compare.changedRatio,
          missingChecks,
          note: note.trim() || (finalStatus === 'done' ? '现场与效果图一致' : finalStatus === 'mismatch' ? '图像比对发现明显不符' : `缺项：${missingChecks.join('、') || '需复核'}`),
          photo: photoDataUrl,
          diffOverlay: compare.diffOverlay || '',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '提交失败')
      onSubmitted(data.records)
      setStep('done')
    } catch (err) {
      setError((err as Error).message || '提交失败')
    } finally {
      setBusy(false)
    }
  }

  const missingNow = activeSite ? activeSite.checks.filter((c) => !checkedItems.includes(c)) : []

  return (
    <div className="mobile-wrap">
      <div className="mobile-shell">
        <header className="mob-header">
          {step !== 'list' ? (
            <button type="button" className="mob-back" aria-label="返回" onClick={() => setStep('list')}>
              <ArrowLeft size={16} />
            </button>
          ) : (
            <span className="brand-icon small" aria-hidden="true">
              <MapPin size={14} />
            </span>
          )}
          <div className="mob-title">
            <b>{step === 'list' ? '现场验收打卡' : `${activeSite?.id} · ${activeSite?.name}`}</b>
            <small>
              <ShieldCheck size={11} className="ico-ok" /> 仅项目内部
            </small>
          </div>
          <button type="button" className="ghost-btn compact" onClick={onOpenAdmin}>
            <Grid size={13} />
            <span>看板</span>
          </button>
        </header>

        {/* Step Indicator (≤3 Steps) */}
        {step !== 'list' && (
          <div className="mob-steps">
            <span className="mob-step done">1 选点位</span>
            <span className={`mob-step ${step === 'photo' ? 'active' : 'done'}`}>2 拍实景</span>
            <span className={`mob-step ${step === 'confirm' ? 'active' : step === 'done' ? 'done' : ''}`}>3 确认提交</span>
          </div>
        )}

        <div className="mob-body">
          {step === 'list' && (
            <>
              <div className="mob-progress-card">
                <div className="mob-prog-head">
                  <b>
                    {summary.done}
                    <small> / {summary.total}</small>
                  </b>
                  <span className="mob-pct">{summary.percent}%</span>
                </div>
                <div className="score-track">
                  <div className="score-fill done" style={{ width: `${summary.percent}%` }} />
                </div>
                <div className="mob-prog-pills">
                  <span>待办 {summary.pending}</span>
                  <span className="num-warn">缺项 {summary.missing}</span>
                  <span className="num-danger">不符 {summary.mismatch}</span>
                </div>
              </div>

              <div className="mob-filter-row">
                {(['all', 'pending', 'done', 'missing', 'mismatch'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={filter === k ? 'active' : ''}
                    onClick={() => setFilter(k)}
                  >
                    {k === 'all' ? '全部' : k === 'pending' ? '待打卡' : k === 'done' ? '已完成' : k === 'missing' ? '缺项' : '不符'}
                  </button>
                ))}
              </div>

              {visibleSites.length > 0 ? (
                <div className="mob-site-list">
                  {visibleSites.map((site) => {
                    const rec = latest.get(site.id)
                    const st = rec?.status || 'pending'
                    return (
                      <div key={site.id} className="mob-site-card">
                        <img src={rec?.photo || site.reference} alt={site.name} />
                        <div className="mob-site-info">
                          <div className="mob-site-top">
                            <b>
                              {site.id} · {site.name}
                            </b>
                            <span className={`pill ${st}`}>
                              {st === 'done' ? '已完成' : st === 'missing' ? '缺项' : st === 'mismatch' ? '不符' : '待打卡'}
                            </span>
                          </div>
                          <small>
                            {site.zone} · {site.worker}
                          </small>
                        </div>
                        <button type="button" className="stamp compact" onClick={() => handlePickSite(site)}>
                          <Camera size={13} />
                          <span>打卡</span>
                        </button>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="table-empty">
                  <Clipboard size={20} className="ico-muted" />
                  <b>暂无点位</b>
                  <button type="button" className="stamp" onClick={onOpenAdmin}>
                    去后台新建点位
                  </button>
                </div>
              )}

              {sites.length > 0 && (
                <a className="ghost-btn full" href="/api/export.csv" download="site-checkin-progress.csv">
                  <Download size={13} />
                  <span>导出进度表 CSV</span>
                </a>
              )}
            </>
          )}

          {step === 'photo' && activeSite && (
            <div className="mob-step-card">
              <div className="ref-preview-box">
                <span className="ref-tag">点位效果图</span>
                <img src={activeSite.reference} alt={activeSite.name} />
              </div>
              <div className="check-tags">
                {activeSite.checks.map((c) => (
                  <span key={c} className="check-tag">
                    {c}
                  </span>
                ))}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-input"
                aria-label="拍照或选择现场照片"
                onChange={(e) => {
                  void handlePhotoSelect(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <button
                type="button"
                className="stamp full tall"
                disabled={busy}
                onClick={() => fileRef.current?.click()}
              >
                <Camera size={16} />
                <span>{busy ? '正在比对图像…' : '拍照 / 选图上传'}</span>
                <ArrowRight size={14} />
              </button>
              {error && (
                <div className="inline-err" role="alert">
                  <CircleX size={13} />
                  <span>{error}</span>
                </div>
              )}
            </div>
          )}

          {step === 'confirm' && activeSite && compare && (
            <div className="mob-step-card">
              <div className="mob-compare-pair">
                <figure>
                  <figcaption>效果图</figcaption>
                  <img src={activeSite.reference} alt="效果图" />
                </figure>
                <figure>
                  <figcaption>差异热区 · {compare.score}%</figcaption>
                  <img src={compare.diffOverlay || photoDataUrl} alt="现场对比热区" />
                </figure>
              </div>

              <div className={`result-strip ${compare.status === 'mismatch' ? 'mismatch' : missingNow.length ? 'missing' : 'done'}`}>
                {compare.status === 'mismatch' ? (
                  <>
                    <TriangleAlert size={14} />
                    <b>与效果图明显不符（匹配 {compare.score}%）</b>
                  </>
                ) : missingNow.length > 0 ? (
                  <>
                    <TriangleAlert size={14} />
                    <b>缺项（{missingNow.join('、')}）</b>
                  </>
                ) : (
                  <>
                    <CircleCheck size={14} />
                    <b>与效果图一致（匹配 {compare.score}%）</b>
                  </>
                )}
              </div>

              <div className="checklist-box">
                <span className="checklist-title">勾选已到位物料</span>
                <div className="checklist-grid">
                  {activeSite.checks.map((item) => {
                    const ok = checkedItems.includes(item)
                    return (
                      <button
                        key={item}
                        type="button"
                        className={`chk-pill ${ok ? 'ok' : 'missed'}`}
                        onClick={() => toggleCheck(item)}
                      >
                        {ok ? <CircleCheck size={12} /> : <Clock size={12} />}
                        <span>{item}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <input
                type="text"
                className="mob-note-input"
                aria-label="现场备注"
                placeholder="补充备注（可选）"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />

              <div className="mob-submit-row">
                <button type="button" className="ghost-btn" onClick={() => setStep('photo')}>
                  重拍
                </button>
                <button type="button" className="stamp flex1" disabled={busy} onClick={() => void handleSubmit()}>
                  <CircleCheck size={14} />
                  <span>{busy ? '提交中…' : '确认提交打卡'}</span>
                  <ArrowRight size={13} />
                </button>
              </div>
              {error && (
                <div className="inline-err" role="alert">
                  <CircleX size={13} />
                  <span>{error}</span>
                </div>
              )}
            </div>
          )}

          {step === 'done' && activeSite && (
            <div className="mob-done-card">
              <CircleCheck size={32} className="ico-ok" />
              <b>{activeSite.id} 打卡已同步后台</b>
              <div className="mob-done-actions">
                <button type="button" className="stamp full" onClick={() => setStep('list')}>
                  继续下一个点位
                </button>
                <button type="button" className="ghost-btn full" onClick={onOpenAdmin}>
                  去看板看进度
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
