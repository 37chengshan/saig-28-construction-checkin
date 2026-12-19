import test from 'node:test'
import assert from 'node:assert/strict'
import { compareSamples } from '../src/lib/imageCompare.mjs'
import { acceptanceLedgerCsv, latestBySite, progressCsv, summarize } from '../src/lib/progress.mjs'

const sites = [{ id: 'A', name: '入口', zone: 'A厅', worker: '陈师傅' }, { id: 'B', name: '舞台', zone: 'B厅', worker: '王师傅' }]

test('相同图像返回 match 且得分 100', () => {
  const pixels = [255, 255, 255, 255, 20, 30, 40, 255]
  const result = compareSamples(pixels, pixels)
  assert.equal(result.status, 'match')
  assert.equal(result.score, 100)
})

test('整块明显差异返回 mismatch', () => {
  const reference = Array.from({ length: 400 }, (_, i) => i % 4 === 3 ? 255 : 245)
  const actual = Array.from({ length: 400 }, (_, i) => i % 4 === 3 ? 255 : 0)
  const result = compareSamples(reference, actual)
  assert.equal(result.status, 'mismatch')
  assert.ok(result.score < 20)
})

test('轻微拍摄差异进入人工复核或匹配，不误报明显不符', () => {
  const reference = Array.from({ length: 400 }, (_, i) => i % 4 === 3 ? 255 : 150)
  const actual = reference.map((value, i) => i % 4 === 3 ? value : Math.min(255, value + 12))
  assert.notEqual(compareSamples(reference, actual).status, 'mismatch')
})

test('空项目与各类状态进度正确', () => {
  assert.deepEqual(summarize([], []), { done: 0, missing: 0, mismatch: 0, pending: 0, total: 0, percent: 0 })
  const records = [{ siteId: 'A', status: 'done', createdAt: '2026-12-18T01:00:00Z', note: '' }]
  assert.deepEqual(summarize(sites, records), { done: 1, missing: 0, mismatch: 0, pending: 1, total: 2, percent: 50 })
  records.push({ siteId: 'B', status: 'mismatch', createdAt: '2026-12-18T02:00:00Z', note: '缺背板' })
  assert.equal(summarize(sites, records).mismatch, 1)
  assert.equal(summarize(sites, records).percent, 50)
})

test('同一点位重复打卡只保留最新记录，CSV 与进度一致', () => {
  const records = [{ siteId: 'A', status: 'missing', createdAt: '2026-12-18T01:00:00Z', note: '缺桌牌' }, { siteId: 'A', status: 'done', createdAt: '2026-12-18T02:00:00Z', note: '已补齐' }]
  assert.equal(latestBySite(records).get('A').status, 'done')
  assert.equal(summarize(sites, records).pending, 1)
  const csv = progressCsv(sites, records)
  assert.match(csv, /已完成/)
  assert.doesNotMatch(csv, /缺项/)
  assert.equal(csv.trim().split('\r\n').length, 3)
  assert.match(csv, /项目团队成员可见/)
})

test('采样数据异常有明确错误', () => {
  assert.throws(() => compareSamples([0, 0, 0], [0, 0, 0]), /尺寸/)
  assert.throws(() => compareSamples([0, 0, 0, 255], []), /尺寸/)
})

test('施工验收台账 CSV 包含时间水印与整改联动状态', () => {
  const fullSites = [
    { id: 'A-01', name: '入口背板', zone: 'A厅', worker: '陈师傅', due: '10:30', checks: ['背板', '签到台'] },
    { id: 'B-01', name: '主舞台', zone: 'B厅', worker: '赵师傅', due: '13:00', checks: ['地毯', '大屏'] },
  ]
  const recs = [
    { siteId: 'A-01', status: 'mismatch', score: 18, watermarkTime: '2026-12-18 10:15:00', createdAt: '2026-12-18T02:15:00Z', note: '空场地未搭背板' },
  ]
  const notifs = [
    { id: 'ntf-1', siteId: 'A-01', siteName: '入口背板', worker: '陈师傅', kind: 'anomaly_rectify', status: 'sent', message: '请返工', createdAt: '2026-12-18T02:15:01Z' },
  ]
  const ledger = acceptanceLedgerCsv(fullSites, recs, notifs)
  assert.match(ledger, /照片时间水印/)
  assert.match(ledger, /2026-12-18 10:15:00/)
  assert.match(ledger, /异常待整改/)
  assert.match(ledger, /已派发（异常整改/)
  assert.match(ledger, /仅项目团队成员可见/)
})
