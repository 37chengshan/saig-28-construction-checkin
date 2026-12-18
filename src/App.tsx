import { useCallback, useEffect, useState } from 'react'
import { AdminApp } from './AdminApp'
import { MobileApp } from './MobileApp'
import type { Site } from './data/sites'
import type { CheckRecord } from './lib/progress.mjs'

export default function App() {
  const [sites, setSites] = useState<Site[]>([])
  const [records, setRecords] = useState<CheckRecord[]>([])
  const [loaded, setLoaded] = useState(false)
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
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    void refreshStore()
  }, [refreshStore])

  const openMobileFor = (siteId?: string) => {
    setCheckinSiteId(siteId || null)
    setMode('mobile')
  }

  if (!loaded) return <div className="loading-shell">加载中…</div>

  if (mode === 'mobile') {
    return (
      <MobileApp
        sites={sites}
        records={records}
        initialSiteId={checkinSiteId}
        onClearInitial={() => setCheckinSiteId(null)}
        onSubmitted={(nextRecords) => setRecords(nextRecords)}
        onOpenAdmin={() => {
          setCheckinSiteId(null)
          setMode('admin')
          void refreshStore()
        }}
      />
    )
  }

  return (
    <AdminApp
      sites={sites}
      records={records}
      onSitesChange={setSites}
      onRecordsChange={setRecords}
      onOpenMobile={openMobileFor}
    />
  )
}
