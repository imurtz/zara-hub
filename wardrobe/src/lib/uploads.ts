import type { Category, Hang, Product, Slot, Stage, Tone } from './types'
import { TONE_HEX } from './types'

export type UploadError = 'errType' | 'errBig' | 'errAlpha' | 'errRead'
export interface Prepared { blob: Blob; px: [number, number]; hex: string }

const load = (file: Blob) => new Promise<HTMLImageElement>((ok, no) => {
  const img = new Image(); const url = URL.createObjectURL(file)
  img.onload = () => { URL.revokeObjectURL(url); ok(img) }
  img.onerror = () => { URL.revokeObjectURL(url); no(new Error('errRead')) }
  img.src = url
})

/** Checks the background is transparent, trims empty margins, caps the size and finds the main colour. */
export async function prepare(file: File): Promise<Prepared> {
  if (!['image/png', 'image/webp'].includes(file.type)) throw new Error('errType')
  if (file.size > 15 * 1024 * 1024) throw new Error('errBig')
  const img = await load(file)
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k))
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h
  const cx = cv.getContext('2d', { willReadFrequently: true }); if (!cx) throw new Error('errRead')
  cx.drawImage(img, 0, 0, w, h)
  const d = cx.getImageData(0, 0, w, h).data
  let x0 = w, y0 = h, x1 = -1, y1 = -1, clear = 0
  const bins = new Map<number, [number, number, number, number]>()
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4
    if (d[i + 3] < 20) { clear++; continue }
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
    if ((x + y) % 3 === 0 && d[i + 3] > 200) {
      const key = ((d[i] >> 5) << 6) | ((d[i + 1] >> 5) << 3) | (d[i + 2] >> 5)
      const b = bins.get(key) ?? [0, 0, 0, 0]
      b[0] += d[i]; b[1] += d[i + 1]; b[2] += d[i + 2]; b[3]++; bins.set(key, b)
    }
  }
  if (x1 < 0) throw new Error('errRead')
  if (clear < w * h * 0.02) throw new Error('errAlpha')
  const top = [...bins.values()].sort((a, b) => b[3] - a[3])[0] ?? [128, 128, 128, 1]
  const hex = '#' + top.slice(0, 3).map((v) => Math.round(v / top[3]).toString(16).padStart(2, '0')).join('')
  const pad = 4, sx = Math.max(0, x0 - pad), sy = Math.max(0, y0 - pad), sw = Math.min(w, x1 + pad) - sx, sh = Math.min(h, y1 + pad) - sy
  const out = document.createElement('canvas'); out.width = sw; out.height = sh
  out.getContext('2d')!.drawImage(cv, sx, sy, sw, sh, 0, 0, sw, sh)
  const blob = await new Promise<Blob | null>((ok) => out.toBlob(ok, 'image/webp', 0.88))
  if (!blob) throw new Error('errRead')
  return { blob, px: [sw, sh], hex }
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const nearestTone = (hex: string) => {
  const a = rgb(hex); let best: Tone = 'black', min = Infinity
  for (const t of Object.keys(TONE_HEX) as Tone[]) {
    const b = rgb(TONE_HEX[t]); const q = a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0)
    if (q < min) { min = q; best = t }
  }
  return best
}
const STAGE_FOR: Record<Tone, Stage> = { lime: 'aubergine', aubergine: 'lime', coral: 'chrome', chrome: 'coral', ivory: 'aubergine', black: 'coral', blue: 'coral', green: 'coral', brown: 'lime' }
const SHAPE: Record<Category, { hang: Hang; slot: Slot; height: number }> = {
  coats: { hang: 'shoulder', slot: 'outer', height: 1.18 }, jackets: { hang: 'shoulder', slot: 'outer', height: 0.9 },
  dresses: { hang: 'shoulder', slot: 'dress', height: 1.32 }, tops: { hang: 'shoulder', slot: 'top', height: 0.72 },
  bottoms: { hang: 'clip', slot: 'bottom', height: 1.04 }, shoes: { hang: 'tray', slot: 'shoes', height: 0.32 },
  accessories: { hang: 'hook', slot: 'extra', height: 0.6 },
}
export interface Draft { id: string; name: string; price: number; category: Category; sizes: string[]; hex: string; px: [number, number]; blob: Blob }

export function toProduct(d: Draft): Product {
  const tone = nearestTone(d.hex), shape = SHAPE[d.category], ratio = d.px[0] / d.px[1]
  return {
    id: d.id, name: { ar: d.name, en: d.name }, word: { ar: d.name.split(/\s+/)[0], en: d.name.split(/\s+/)[0] },
    note: { ar: '', en: '' }, fabric: { ar: '', en: '' }, category: d.category, slot: shape.slot, hang: shape.hang, price: d.price, sizes: d.sizes,
    colours: [{ id: tone, file: URL.createObjectURL(d.blob), hex: d.hex }], px: d.px,
    // Very wide photos are scaled down so they never swamp their neighbours.
    height: Math.min(shape.height, 1.05 / ratio), stage: STAGE_FOR[tone], uploaded: true,
  }
}

const open = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('dolab', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('pieces', { keyPath: 'id' })
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error)
})
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((ok, no) => {
      const tx = db.transaction('pieces', mode); const r = fn(tx.objectStore('pieces'))
      tx.oncomplete = () => ok(r.result); tx.onerror = tx.onabort = () => no(tx.error)
    })
  } finally { db.close() }
}
export const savePiece = (d: Draft) => run('readwrite', (s) => s.put(d))
export const deletePiece = (id: string) => run('readwrite', (s) => s.delete(id))
export const loadPieces = () => run<Draft[]>('readonly', (s) => s.getAll())
