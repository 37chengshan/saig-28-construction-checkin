export function latestBySite(records) {
  const latest = new Map()
  for (const record of [...records].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) latest.set(record.siteId, record)
  return latest
}

export function summarize(sites, records) {
  const latest = latestBySite(records)
  const counts = { done: 0, missing: 0, mismatch: 0, pending: 0 }
  for (const site of sites) {
    const record = latest.get(site.id)
    counts[record?.status || 'pending'] += 1
  }
  return { ...counts, total: sites.length, percent: sites.length ? Math.round(counts.done / sites.length * 100) : 0 }
}

export function progressCsv(sites, records) {
  const latest = latestBySite(records)
  const statusNames = { done: '已完成', missing: '缺项', mismatch: '与效果图不符', pending: '待打卡' }
  const escape = (value) => `"${String(value).replaceAll('"', '""')}"`
  const rows = sites.map((site) => {
    const record = latest.get(site.id)
    return [site.id, site.name, site.zone, site.worker, statusNames[record?.status || 'pending'], record?.note || '', record ? new Date(record.createdAt).toLocaleString('zh-CN', { hour12: false }) : '', record ? '项目内部' : '']
  })
  return '\ufeff' + [['点位编号', '点位名称', '区域', '负责人', '状态', '复核说明', '打卡时间', '照片范围'], ...rows].map((row) => row.map(escape).join(',')).join('\r\n')
}
