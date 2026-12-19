const CHANGE_THRESHOLD = 42
const HISTOGRAM_BINS = 16
const BIN_WIDTH = 256 / HISTOGRAM_BINS

/** Compare equally sized RGBA samples. Alpha does not affect the score. */
export function compareSamples(reference, actual) {
  if (reference.length !== actual.length || reference.length % 4 !== 0 || reference.length === 0) {
    throw new Error('图像采样尺寸不一致')
  }
  let rgbDistance = 0
  let grayDistance = 0
  let changed = 0
  const histogramA = new Array(HISTOGRAM_BINS).fill(0)
  const histogramB = new Array(HISTOGRAM_BINS).fill(0)
  for (let i = 0; i < reference.length; i += 4) {
    const r = Math.abs(reference[i] - actual[i])
    const g = Math.abs(reference[i + 1] - actual[i + 1])
    const b = Math.abs(reference[i + 2] - actual[i + 2])
    const delta = (r + g + b) / 3
    rgbDistance += delta
    const grayA = reference[i] * 0.2126 + reference[i + 1] * 0.7152 + reference[i + 2] * 0.0722
    const grayB = actual[i] * 0.2126 + actual[i + 1] * 0.7152 + actual[i + 2] * 0.0722
    grayDistance += Math.abs(grayA - grayB)
    if (delta > CHANGE_THRESHOLD) changed++
    histogramA[Math.min(HISTOGRAM_BINS - 1, Math.floor(grayA / BIN_WIDTH))]++
    histogramB[Math.min(HISTOGRAM_BINS - 1, Math.floor(grayB / BIN_WIDTH))]++
  }
  const pixels = reference.length / 4
  const meanDifference = rgbDistance / pixels / 255
  const luminanceDifference = grayDistance / pixels / 255
  const changedRatio = changed / pixels
  const histogramDifference =
    histogramA.reduce((sum, value, index) => sum + Math.abs(value / pixels - histogramB[index] / pixels), 0) / 2
  const score = Math.max(0, Math.min(100, Math.round(100 * (1 - meanDifference * 1.8 - histogramDifference * 0.35))))
  const status = classifyDifference(meanDifference, changedRatio, histogramDifference)
  return { score, status, meanDifference, luminanceDifference, changedRatio, histogramDifference }
}

function classifyDifference(mean, changed, histogram) {
  if (mean >= 0.12 || changed >= 0.35) return 'mismatch'
  if (mean >= 0.09 || changed >= 0.18 || histogram >= 0.18) return 'review'
  return 'match'
}

export async function sampleImage(source, size = 64) {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.src = source
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, 0, 0, size, size)
  return context.getImageData(0, 0, size, size).data
}

export async function buildDiffOverlay(referenceSource, actualSource, width = 320, height = 220) {
  const [imgA, imgB] = await Promise.all(
    [referenceSource, actualSource].map(async (src) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.src = src
      await img.decode()
      return img
    })
  )
  const cA = document.createElement('canvas')
  cA.width = width
  cA.height = height
  const ctxA = cA.getContext('2d', { willReadFrequently: true })
  ctxA.drawImage(imgA, 0, 0, width, height)
  const dA = ctxA.getImageData(0, 0, width, height).data

  const cB = document.createElement('canvas')
  cB.width = width
  cB.height = height
  const ctxB = cB.getContext('2d', { willReadFrequently: true })
  ctxB.drawImage(imgB, 0, 0, width, height)
  const imgDataB = ctxB.getImageData(0, 0, width, height)
  const dB = imgDataB.data

  for (let i = 0; i < dA.length; i += 4) {
    const delta = (Math.abs(dA[i] - dB[i]) + Math.abs(dA[i + 1] - dB[i + 1]) + Math.abs(dA[i + 2] - dB[i + 2])) / 3
    if (delta > CHANGE_THRESHOLD) {
      dB[i] = Math.min(255, Math.round(dB[i] * 0.45 + 220 * 0.55))
      dB[i + 1] = Math.round(dB[i + 1] * 0.35)
      dB[i + 2] = Math.round(dB[i + 2] * 0.35)
    }
  }
  ctxB.putImageData(imgDataB, 0, 0)
  return cB.toDataURL('image/png')
}

export async function compareImages(referenceSource, actualSource) {
  const [reference, actual] = await Promise.all([sampleImage(referenceSource), sampleImage(actualSource)])
  const metrics = compareSamples(reference, actual)
  try {
    const diffOverlay = await buildDiffOverlay(referenceSource, actualSource)
    return { ...metrics, diffOverlay }
  } catch {
    // The preview is optional. Preserve the completed comparison if canvas export fails.
    return { ...metrics, diffOverlay: '' }
  }
}
