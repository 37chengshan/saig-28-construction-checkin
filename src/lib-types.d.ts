declare module '*.mjs' {
  export interface CompareResult {
    score: number
    status: 'match' | 'review' | 'mismatch'
    meanDifference: number
    luminanceDifference: number
    changedRatio: number
    histogramDifference: number
    diffOverlay?: string
  }
  export function compareImages(referenceSource: string, actualSource: string): Promise<CompareResult>
  export function compareSamples(reference: Uint8ClampedArray, actual: Uint8ClampedArray): CompareResult

  export interface CheckRecord {
    id?: string
    siteId: string
    status: 'done' | 'missing' | 'mismatch'
    score?: number
    changedRatio?: number
    missingChecks?: string[]
    watermarkTime?: string
    createdAt: string
    note?: string
    photo?: string
    diffOverlay?: string
    scope?: string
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

  export function latestBySite(records: CheckRecord[]): Map<string, CheckRecord>
  export function summarize(
    sites: Array<{ id: string }>,
    records: CheckRecord[]
  ): { done: number; missing: number; mismatch: number; pending: number; total: number; percent: number }
  export function progressCsv(
    sites: Array<{ id: string; name: string; zone: string; worker: string }>,
    records: CheckRecord[]
  ): string
  export function acceptanceLedgerCsv(
    sites: Array<{ id: string; name: string; zone: string; worker: string; due?: string; checks?: string[] }>,
    records: CheckRecord[],
    notifications?: RectifyNotification[]
  ): string
}
