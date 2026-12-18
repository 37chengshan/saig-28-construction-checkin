import type { Site } from '../data/sites'
export interface CheckRecord { siteId: string; status: 'done'|'missing'|'mismatch'; createdAt: string; note: string; photo?: string }
export declare function latestBySite(records: CheckRecord[]): Map<string, CheckRecord>
export declare function summarize(sites: Site[], records: CheckRecord[]): { done:number; missing:number; mismatch:number; pending:number; total:number; percent:number }
export declare function progressCsv(sites: Site[], records: CheckRecord[]): string
