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
    return [site.id, site.name, site.zone, site.worker, statusNames[record?.status || 'pending'], record?.note || '', record ? new Date(record.createdAt).toLocaleString('zh-CN', { hour12: false }) : '', record ? '项目团队成员可见' : '']
  })
  return '\ufeff' + [['点位编号', '点位名称', '区域', '负责人', '状态', '复核说明', '打卡时间', '照片范围'], ...rows].map((row) => row.map(escape).join(',')).join('\r\n')
}

export function acceptanceLedgerCsv(sites, records, notifications = []) {
  const latest = latestBySite(records)
  const statusNames = { done: '验收通过', missing: '缺项待补', mismatch: '异常待整改', pending: '未打卡' }
  const latestNotif = new Map()
  for (const n of [...notifications].sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))) {
    latestNotif.set(n.siteId, n)
  }
  const escape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`
  const rows = sites.map((site) => {
    const rec = latest.get(site.id)
    const st = rec?.status || 'pending'
    const nf = latestNotif.get(site.id)
    const notifDesc = nf
      ? `${nf.status === 'resolved' ? '已处理' : '已派发'}（${nf.kind === 'urge_pending' ? '未完成催办' : '异常整改'} · ${new Date(nf.createdAt).toLocaleString('zh-CN', { hour12: false })}）`
      : st === 'done'
        ? '正常无需整改'
        : '待派发'
    return [
      site.id,
      site.name,
      site.zone,
      site.worker,
      site.due || '',
      Array.isArray(site.checks) ? site.checks.join(' / ') : '',
      statusNames[st],
      typeof rec?.score === 'number' ? `${rec.score}%` : '—',
      rec?.watermarkTime || (rec ? new Date(rec.createdAt).toLocaleString('zh-CN', { hour12: false }) : '—'),
      rec?.note || '',
      notifDesc,
      '仅项目团队成员可见',
    ]
  })
  const header = [
    '点位编号',
    '工序/点位名称',
    '所属区域',
    '责任施工人',
    '计划节点',
    '核验标准项',
    '验收状态',
    '图像匹配度',
    '照片时间水印',
    '现场复核备注',
    '整改/催办联动状态',
    '资料可见范围',
  ]
  return '\ufeff' + [header, ...rows].map((row) => row.map(escape).join(',')).join('\r\n')
}
