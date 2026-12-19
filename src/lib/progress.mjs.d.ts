import type { Site } from '../data/sites'
export interface CheckRecord {
  id?: string
  siteId: string
  status: 'done' | 'missing' | 'mismatch'
  score?: number
  changedRatio?: number
  missingChecks?: string[]
  watermarkTime?: string
  createdAt: string
  note: string
  photo?: string
  diffOverlay?: string
}
export interface RectifyNotification {
  id: string
  siteId: string
  siteName: string
  worker: string
  kind: 'urge_pending' | 'anomaly_rectify' | 'missing_supplement'
  status: 'sent' | 'resolved'
  message: string
  createdAt: string
  resolvedAt?: string
}
export declare function latestBySite(records: CheckRecord[]): Map<string, CheckRecord>
export declare function summarize(sites: Site[], records: CheckRecord[]): { done: number; missing: number; mismatch: number; pending: number; total: number; percent: number }
export declare function progressCsv(sites: Site[], records: CheckRecord[]): string
export declare function acceptanceLedgerCsv(sites: Site[], records: CheckRecord[], notifications?: RectifyNotification[]): string
