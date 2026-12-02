/**
 * 标尺照缩略图：离线环境没有真实照片文件时，用内联 SVG 生成一张
 * 「贴在标尺上的读数」示意图，data URL 可直接放进 <img src>，也能随
 * localStorage 一起持久化。真实补拍走 FileReader 得到的 dataURL。
 */

export interface RulerThumbOptions {
  markCm?: number
  title?: string
  muted?: boolean
  width?: number
  height?: number
}

export function rulerThumbDataUrl(options: RulerThumbOptions = {}): string {
  const markCm = options.markCm ?? 30
  const title = options.title ?? '标尺读数'
  const muted = options.muted ?? false
  const w = options.width ?? 360
  const h = options.height ?? 150
  const rulerX = 34
  const rulerY = 52
  const rulerW = w - 68
  const rulerH = 52
  const maxCm = 60
  const pxPerCm = rulerW / maxCm
  const markX = rulerX + Math.min(maxCm, Math.max(0, markCm)) * pxPerCm

  const ticks: string[] = []
  for (let cm = 0; cm <= maxCm; cm += 1) {
    const x = rulerX + cm * pxPerCm
    const major = cm % 10 === 0
    const mid = cm % 5 === 0
    const len = major ? 22 : mid ? 16 : 10
    const stroke = major ? '#5b4a1f' : '#8a7a45'
    ticks.push(
      `<line x1="${x.toFixed(1)}" y1="${rulerY}" x2="${x.toFixed(1)}" y2="${rulerY + len}" stroke="${stroke}" stroke-width="${major ? 2 : 1}"/>`,
    )
    if (major) {
      ticks.push(
        `<text x="${x.toFixed(1)}" y="${rulerY + 38}" font-size="13" fill="#5b4a1f" text-anchor="middle" font-family="monospace">${cm}</text>`,
      )
    }
  }

  const opacity = muted ? 0.55 : 1
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" rx="10" fill="#fbf7ea"/>
  <text x="16" y="26" font-size="14" fill="#6b5b2e" font-family="PingFang SC, Microsoft YaHei, sans-serif">${title}</text>
  <g opacity="${opacity}">
    <rect x="${rulerX}" y="${rulerY}" width="${rulerW}" height="${rulerH}" rx="4" fill="#f0dfa6" stroke="#8a7a45" stroke-width="2"/>
    ${ticks.join('\n    ')}
    <line x1="${markX.toFixed(1)}" y1="${rulerY - 8}" x2="${markX.toFixed(1)}" y2="${rulerY + rulerH + 6}" stroke="#c2410c" stroke-width="3"/>
    <path d="M ${markX.toFixed(1)} ${rulerY - 14} l -7 10 h 14 z" fill="#c2410c"/>
    <rect x="${Math.min(w - 78, Math.max(8, markX - 34))}" y="${rulerY + rulerH + 10}" width="68" height="22" rx="11" fill="#c2410c"/>
    <text x="${Math.min(w - 44, Math.max(42, markX))}" y="${rulerY + rulerH + 26}" font-size="14" fill="#fff" text-anchor="middle" font-family="monospace" font-weight="bold">${markCm}cm</text>
  </g>
</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
