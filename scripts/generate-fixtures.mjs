import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = fileURLToPath(new URL('../public/', import.meta.url))
await mkdir(path.join(root, 'references'), { recursive: true })
await mkdir(path.join(root, 'demo'), { recursive: true })
const text = (x, y, value, size = 22, color = '#29312e', extra = '') => `<text x="${x}" y="${y}" font-family="Noto Sans CJK SC,PingFang SC,sans-serif" font-size="${size}" fill="${color}" ${extra}>${value}</text>`
function scene(kind = 'backdrop', missing = false) {
  return `<svg xmlns="http://www.w3.org/2000/svg" data-aigc="generated-by-AI" width="960" height="720" viewBox="0 0 960 720"><rect width="960" height="720" fill="#ddd9d0"/><rect y="510" width="960" height="210" fill="#b6b0a4"/><rect x="70" y="70" width="820" height="440" rx="4" fill="#eeeae1" stroke="#7d8077" stroke-width="6"/>
  ${kind === 'backdrop' ? `${missing ? '' : `<rect x="170" y="120" width="620" height="255" rx="8" fill="#395e50"/>${text(480, 235, 'SAIG 活动现场', 52, '#f6f0df', 'text-anchor="middle"')}${text(480, 300, '订单组 · 作品展示', 28, '#d6e0d6', 'text-anchor="middle"')}`}<rect x="245" y="405" width="470" height="105" rx="6" fill="#c4b298"/>${missing ? text(480, 285, '此区域应有主题背板', 34, '#a24b3d', 'text-anchor="middle"') : ''}<rect x="720" y="340" width="80" height="160" fill="#e4ddce" stroke="#7d8077" stroke-width="4"/>${text(760, 430, '导视', 24, '#3c5147', 'text-anchor="middle"')}` : ''}
  ${kind === 'booth' ? `<rect x="180" y="120" width="600" height="90" fill="#92503b"/>${text(480, 180, '市 集 摊 位', 40, '#fff4df', 'text-anchor="middle"')}<rect x="235" y="350" width="490" height="150" fill="#b39570"/><path d="M170 220H790L740 300H220Z" fill="#d6b95f"/>` : ''}
  ${kind === 'screen' ? `<rect x="230" y="130" width="500" height="290" rx="8" fill="#303936"/><rect x="255" y="155" width="450" height="230" fill="#6d8c7d"/>${text(480, 285, '作品展示', 48, '#fff', 'text-anchor="middle"')}<path d="M480 420V480M390 480H570" stroke="#303936" stroke-width="18"/>` : ''}
  ${kind === 'desk' ? `<rect x="180" y="290" width="600" height="180" fill="#b59b7a"/><rect x="270" y="180" width="170" height="100" fill="#f8f4e9" stroke="#51635a" stroke-width="4"/>${text(355, 245, '导师席', 30, '#40554a', 'text-anchor="middle"')}` : ''}
  ${kind === 'wall' ? Array.from({length:12},(_,i)=>`<rect x="${160+(i%4)*165}" y="${120+Math.floor(i/4)*115}" width="140" height="90" fill="${i%3===0?'#b96a4e':'#f8f3e7'}" stroke="#8c8a7f"/>`).join('') : ''}
  ${kind === 'light' ? `<path d="M160 110H800M300 110V210M660 110V210" stroke="#3b4440" stroke-width="14"/><circle cx="300" cy="250" r="65" fill="#57645d"/><circle cx="660" cy="250" r="65" fill="#57645d"/><path d="M250 300L200 460M710 300L760 460" stroke="#edce86" stroke-width="70" opacity=".45"/>` : ''}
  ${kind === 'rest' ? `<ellipse cx="480" cy="200" rx="270" ry="95" fill="#809073"/><path d="M480 200V490" stroke="#6f6451" stroke-width="16"/><rect x="280" y="350" width="400" height="70" rx="12" fill="#bb9f7c"/><path d="M320 420V500M640 420V500" stroke="#6f6451" stroke-width="16"/>` : ''}
  ${kind === 'storage' ? `<rect x="170" y="160" width="270" height="290" fill="#a89370"/><rect x="500" y="220" width="270" height="230" fill="#a89370"/><path d="M170 230H440M500 280H770" stroke="#76664f" stroke-width="5"/>${text(305, 310, '物料 A', 34, '#f5ebd8', 'text-anchor="middle"')}${text(635, 350, '物料 B', 34, '#f5ebd8', 'text-anchor="middle"')}` : ''}
  ${text(930, 690, 'AI生成', 20, '#4d504b', 'text-anchor="end"')}</svg>`
}
for (const kind of ['backdrop', 'booth', 'screen', 'desk', 'wall', 'light', 'rest', 'storage']) {
  const svg = scene(kind)
  await writeFile(path.join(root, 'references', `${kind}.svg`), svg)
  if (kind === 'backdrop') {
    await sharp(Buffer.from(svg)).png().withMetadata({ exif: { IFD0: { ImageDescription: 'AI生成 / AIGC=generated-by-AI' } } }).toFile(path.join(root, 'demo', 'matching.png'))
    const mismatch = scene(kind, true)
    await writeFile(path.join(root, 'demo', 'missing-backdrop.svg'), mismatch)
    await sharp(Buffer.from(mismatch)).png().withMetadata({ exif: { IFD0: { ImageDescription: 'AI生成 / AIGC=generated-by-AI' } } }).toFile(path.join(root, 'demo', 'missing-backdrop.png'))
  }
}
console.log('参考效果图与相符/缺项样例已生成')
