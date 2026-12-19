import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft } from 'kubai-icons-react'
import { AdminApp } from './AdminApp'
import { MobileApp } from './MobileApp'
import type { Site } from './data/sites'
import type { CheckRecord, RectifyNotification } from './lib/progress.mjs'

export default function App() {
  const [sites, setSites] = useState<Site[]>([])
  const [records, setRecords] = useState<CheckRecord[]>([])
  const [notifications, setNotifications] = useState<RectifyNotification[]>([])
  const [loaded, setLoaded] = useState(false)
  const [fromHub] = useState(() => new URLSearchParams(window.location.search).get('from') === 'hub')
  const [mode, setMode] = useState<'admin' | 'mobile'>(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('mode') === 'mobile') return 'mobile'
    if (params.get('mode') === 'admin') return 'admin'
    return window.innerWidth <= 760 ? 'mobile' : 'admin'
  })
  const [checkinSiteId, setCheckinSiteId] = useState<string | null>(null)

  const refreshStore = useCallback(async () => {
    try {
      const res = await fetch('/api/store')
      const data = await res.json()
      setSites(Array.isArray(data.sites) ? data.sites : [])
      setRecords(Array.isArray(data.records) ? data.records : [])
      setNotifications(Array.isArray(data.notifications) ? data.notifications : [])
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    void refreshStore()
  }, [refreshStore])

  useEffect(() => {
    const onResize = () => {
      const params = new URLSearchParams(window.location.search)
      if (!params.get('mode')) {
        setMode(window.innerWidth <= 760 ? 'mobile' : 'admin')
      }
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const openMobileFor = (siteId?: string) => {
    setCheckinSiteId(siteId || null)
    setMode('mobile')
  }

  if (!loaded) return <div className="loading-shell">加载中…</div>

  return (
    <>
      {fromHub && (
        <div className="hub-return-bar">
          <a className="hub-return-link" href="http://127.0.0.1:4180/">
            <ArrowLeft size={13} />
            <span>返回总站</span>
          </a>
          <span className="hub-return-meta">蜂鸟现场 · 施工验收</span>
        </div>
      )}
      {mode === 'mobile' ? (
        <MobileApp
          sites={sites}
          records={records}
          initialSiteId={checkinSiteId}
          onClearInitial={() => setCheckinSiteId(null)}
          onSubmitted={(nextRecords, nextNotifs) => {
            setRecords(nextRecords)
            if (nextNotifs) setNotifications(nextNotifs)
          }}
          onOpenAdmin={() => {
            setCheckinSiteId(null)
            setMode('admin')
            void refreshStore()
          }}
        />
      ) : (
        <AdminApp
          sites={sites}
          records={records}
          notifications={notifications}
          onSitesChange={setSites}
          onRecordsChange={setRecords}
          onNotificationsChange={setNotifications}
          onOpenMobile={openMobileFor}
        />
      )}
    </>
  )
}
