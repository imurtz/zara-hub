import * as THREE from 'three'

const cache = new Map<string, { tex: THREE.Texture; used: number }>()
const pending = new Map<string, Promise<THREE.Texture>>()
const LIMIT = 46
let tick = 0

export function peek(url: string) {
  const hit = cache.get(url)
  if (hit) hit.used = ++tick
  return hit?.tex ?? null
}
export function fetchTexture(url: string, gl: THREE.WebGLRenderer): Promise<THREE.Texture> {
  const hit = peek(url)
  if (hit) return Promise.resolve(hit)
  let p = pending.get(url)
  if (!p) {
    p = new THREE.TextureLoader().loadAsync(url).then((tex) => {
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
      cache.set(url, { tex, used: ++tick })
      // Oldest pieces are freed first; anything on screen was touched recently.
      if (cache.size > LIMIT) {
        const old = [...cache].sort((a, b) => a[1].used - b[1].used)[0]
        old[1].tex.dispose(); cache.delete(old[0])
      }
      return tex
    }).finally(() => pending.delete(url))
    pending.set(url, p)
  }
  return p
}

const volumes = new Map<string, THREE.DataTexture>()
/** A soft height map built from the outline of the cut-out: full in the middle, flat at the edges. */
export function volumeOf(key: string, tex: THREE.Texture): THREE.DataTexture {
  const hit = volumes.get(key)
  if (hit) return hit
  const img = tex.image as HTMLImageElement
  const W = 48, H = 64
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const cx = cv.getContext('2d', { willReadFrequently: true })!
  cx.drawImage(img, 1, 1, W - 2, H - 2)
  const px = cx.getImageData(0, 0, W, H).data
  let a = new Float32Array(W * H)
  for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3] / 255
  const solid = a.slice()
  for (let pass = 0; pass < 14; pass++) {
    const b = new Float32Array(W * H)
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x
      b[i] = Math.min(solid[i], (a[i] * 2 + a[i - 1] + a[i + 1] + a[i - W] + a[i + W]) / 6)
    }
    a = b
  }
  const out = new Uint8Array(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // Flip: texture rows run bottom-up. The square root rounds the profile.
    const v = Math.round(Math.sqrt(a[(H - 1 - y) * W + x]) * 255), i = (y * W + x) * 4
    out[i] = out[i + 1] = out[i + 2] = v; out[i + 3] = 255
  }
  const t = new THREE.DataTexture(out, W, H)
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true
  volumes.set(key, t)
  return t
}
