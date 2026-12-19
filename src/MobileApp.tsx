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
import { DEMO_MANUAL_EMPTY_KEY, buildFallbackPresetRecords, ensurePresetDemoCheckins } from './AdminApp'
import { compareImages, type CompareResult } from './lib/imageCompare.mjs'
import { latestBySite, summarize, type CheckRecord, type RectifyNotification } from './lib/progress.mjs'
import { useTheme } from './theme'

type MobileStep = 'list' | 'photo' | 'confirm' | 'done'

function formatNowWatermark(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function stampWatermarkOnCanvas(canvas: HTMLCanvasElement, site: Site, tsText: string): string {
  const ctx = canvas.getContext('2d')!
  const w = canvas.width
  const h = canvas.height
  const barH = Math.max(38, Math.round(h * 0.085))
  const fs = Math.max(12, Math.round(barH * 0.34))

  ctx.save()
  const grad = ctx.createLinearGradient(0, h - barH * 1.4, 0, h)
  grad.addColorStop(0, 'rgba(15, 23, 42, 0)')
  grad.addColorStop(0.35, 'rgba(15, 23, 42, 0.68)')
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.86)')
  ctx.fillStyle = grad
  ctx.fillRect(0, h - barH * 1.4, w, barH * 1.4)

  ctx.fillStyle = '#00a58b'
  ctx.fillRect(12, h - barH + 7, 3.5, barH - 14)

  ctx.fillStyle = '#ffffff'
  ctx.font = `600 ${fs}px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`
  ctx.textBaseline = 'top'
  ctx.fillText(`${tsText}  ·  ${site.id} ${site.name}`, 22, h - barH + 6)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.84)'
  ctx.font = `500 ${Math.max(10, Math.round(fs * 0.82))}px -apple-system, "PingFang SC", sans-serif`
  ctx.fillText(`区域：${site.zone}  ·  责任人：${site.worker}  ·  现场施工记录`, 22, h - barH + 9 + fs)
  ctx.restore()

  return canvas.toDataURL('image/jpeg', 0.86)
}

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
  onSubmitted: (nextRecords: CheckRecord[], nextNotifs?: RectifyNotification[]) => void
  onOpenAdmin: () => void
}) {
  const [step, setStep] = useState<MobileStep>('list')
  const [theme, toggleTheme] = useTheme()
  const [filter, setFilter] = useState<'all' | SiteStatus>('all')
  const [activeSiteId, setActiveSiteId] = useState<string | null>(initialSiteId)
  const [photoDataUrl, setPhotoDataUrl] = useState('')
  const [watermarkTime, setWatermarkTime] = useState('')
  const [compare, setCompare] = useState<CompareResult | null>(null)
  const [checkedItems, setCheckedItems] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [autoRectifiedMsg, setAutoRectifiedMsg] = useState('')
  const fileRef = useRef<HTMLInputElement | null>(null)

  const rawDoneCount = useMemo(() => summarize(sites, records).done, [sites, records])
  const manualEmpty = useMemo(() => {
    try {
      return localStorage.getItem(DEMO_MANUAL_EMPTY_KEY) === '1'
    } catch {
      return false
    }
  }, [records.length])

  const effectiveRecords = useMemo(() => {
    if (manualEmpty || rawDoneCount >= 3 || sites.length === 0) return records
    return [...records, ...buildFallbackPresetRecords(sites, records)]
  }, [records, sites, manualEmpty, rawDoneCount])

  useEffect(() => {
    if (manualEmpty || sites.length === 0 || rawDoneCount >= 3) return
    let cancelled = false
    void ensurePresetDemoCheckins(sites, records).then((res) => {
      if (cancelled || !res) return
      onSubmitted(res.records, res.notifications)
    })
    return () => {
      cancelled = true
    }
  }, [manualEmpty, sites, rawDoneCount, records, onSubmitted])

  const latest = useMemo(() => latestBySite(effectiveRecords), [effectiveRecords])
  const summary = useMemo(() => summarize(sites, effectiveRecords), [sites, effectiveRecords])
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
        setWatermarkTime('')
        setCompare(null)
        setNote('')
        setError('')
        setAutoRectifiedMsg('')
        setStep('photo')
      }
      onClearInitial()
    }
  }, [initialSiteId, sites, onClearInitial])

  const visibleSites = useMemo(() => {
    if (filter === 'all') return sites
    return sites.filter((s) => (latest.get(s.id)?.status || 'pending') === filter)
  }, [sites, latest, filter])

  // 第 1 步：选工序/点位 -> 进入第 2 步
  const handlePickSite = (site: Site) => {
    setActiveSiteId(site.id)
    setCheckedItems([...site.checks])
    setPhotoDataUrl('')
    setWatermarkTime('')
    setCompare(null)
    setNote('')
    setError('')
    setAutoRectifiedMsg('')
    setStep('photo')
  }

  // 第 2 步：拍照/选照片 -> 原图真实比对 + 自动加盖施工时间水印 -> 进入第 3 步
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

      // 先对无水印原图做客观像素与直方图比对
      const cleanDataUrl = canvas.toDataURL('image/jpeg', 0.85)
      const result = await compareImages(activeSite.reference, cleanDataUrl)

      // 随即自动打上施工时间、点位工序与责任人防伪水印
      const tsText = formatNowWatermark()
      const watermarkedUrl = stampWatermarkOnCanvas(canvas, activeSite, tsText)

      setWatermarkTime(tsText)
      setPhotoDataUrl(watermarkedUrl)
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

  // 第 3 步：提交打卡 -> 落盘后台并在异常时自动触发整改联动通知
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
          watermarkTime,
          note:
            note.trim() ||
            (finalStatus === 'done'
              ? '现场与效果图一致'
              : finalStatus === 'mismatch'
                ? '图像比对发现明显不符'
                : `缺项：${missingChecks.join('、') || '需复核'}`),
          photo: photoDataUrl,
          diffOverlay: compare.diffOverlay || '',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '提交失败')
      onSubmitted(data.records, data.notifications)
      setAutoRectifiedMsg(
        finalStatus === 'done'
          ? ''
          : `已自动向 ${activeSite.worker} 及项目负责人派发异常整改联动通知`
      )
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
              <ShieldCheck size={11} className="ico-ok" /> 施工验收 · 时间水印
            </small>
          </div>
          <button
            type="button"
            className="ghost-btn compact theme-toggle-btn"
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
          <button type="button" className="ghost-btn compact" onClick={onOpenAdmin}>
            <Grid size={13} />
            <span>看板</span>
          </button>
        </header>

        {/* 严格 ≤ 3 步指示条 */}
        <div className="mob-steps" aria-label="三步打卡进度">
          <span className={`mob-step ${step === 'list' ? 'active' : 'done'}`}>1 选工序</span>
          <span className={`mob-step ${step === 'photo' ? 'active' : step === 'confirm' || step === 'done' ? 'done' : ''}`}>2 拍照片打水印</span>
          <span className={`mob-step ${step === 'confirm' ? 'active' : step === 'done' ? 'done' : ''}`}>3 提交验收</span>
        </div>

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
                            {site.zone} · {site.worker} · 节点 {site.due}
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
                  <b>当前筛选无工序</b>
                  <button type="button" className="stamp" onClick={() => setFilter('all')}>
                    查看全部工序
                  </button>
                </div>
              )}

              {sites.length > 0 && (
                <a className="ghost-btn full" href="/api/ledger.csv" download="site-acceptance-ledger.csv">
                  <Download size={13} />
                  <span>导出施工验收台账 CSV</span>
                </a>
              )}
            </>
          )}

          {step === 'photo' && activeSite && (
            <div className="mob-step-card">
              <div className="ref-preview-box">
                <span className="ref-tag">点位目标效果图</span>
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
                <span>{busy ? '正在比对并加盖时间水印…' : '拍照 / 选图（自动打时间水印）'}</span>
                <ArrowRight size={14} />
              </button>
              <button
                type="button"
                className="ghost-btn full"
                disabled={busy}
                onClick={async () => {
                  try {
                    const r = await fetch('/demo/matching.png')
                    const blob = await r.blob()
                    await handlePhotoSelect(new File([blob], 'sample-site-photo.png', { type: blob.type || 'image/png' }))
                  } catch {
                    setError('加载示例实拍图失败')
                  }
                }}
              >
                <span>载入示例现场照片（一键体验加水印比对）</span>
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
                  <figcaption>带时间水印实拍</figcaption>
                  <img src={photoDataUrl} alt="带时间水印现场照片" />
                </figure>
                <figure>
                  <figcaption>差异热区 · {compare.score}%</figcaption>
                  <img src={compare.diffOverlay || photoDataUrl} alt="现场对比热区" />
                </figure>
              </div>

              {watermarkTime && (
                <div className="watermark-confirm-pill">
                  <Clock size={12} className="ico-brand" />
                  <span>已打时间水印：{watermarkTime} · {activeSite.id}</span>
                </div>
              )}

              <div className={`result-strip ${compare.status === 'mismatch' ? 'mismatch' : missingNow.length ? 'missing' : 'done'}`}>
                {compare.status === 'mismatch' ? (
                  <>
                    <TriangleAlert size={14} />
                    <b>与效果图明显不符（匹配 {compare.score}% · 提交后自动派发整改通知）</b>
                  </>
                ) : missingNow.length > 0 ? (
                  <>
                    <TriangleAlert size={14} />
                    <b>缺项（{missingNow.join('、')} · 提交后自动派发补齐通知）</b>
                  </>
                ) : (
                  <>
                    <CircleCheck size={14} />
                    <b>与效果图一致（匹配 {compare.score}%）</b>
                  </>
                )}
              </div>

              <div className="checklist-box">
                <span className="checklist-title">核对到位物料</span>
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
              <b>{activeSite.id} 打卡已同步验收台账</b>
              {autoRectifiedMsg && <div className="rectify-auto-banner">{autoRectifiedMsg}</div>}
              <div className="mob-done-actions">
                <button type="button" className="stamp full" onClick={() => setStep('list')}>
                  继续下一个工序
                </button>
                <button type="button" className="ghost-btn full" onClick={onOpenAdmin}>
                  去看板查看台账与通知
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
