'use client'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { findProduct, useShop } from '@/lib/store'
import { T } from '@/lib/i18n'
import { STAGES } from '@/lib/types'
import { chrome } from './Hanger'
import { rail } from './rail'

const H = 2.62, BACK = -5.35, FOV = 35
export const viewWidth = (dist: number, aspect: number) => 2 * Math.tan((FOV * Math.PI) / 360) * dist * aspect
const face = () => getComputedStyle(document.documentElement).getPropertyValue('--font').trim() || 'sans-serif'

/** Draws one word as large as the canvas allows. */
function wordCanvas(text: string, w: number, h: number, colour: string, bg?: string) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h
  const cx = cv.getContext('2d')!
  if (bg) { cx.fillStyle = bg; cx.fillRect(0, 0, w, h) }
  cx.fillStyle = colour; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'
  cx.direction = /[\u0600-\u06ff]/.test(text) ? 'rtl' : 'ltr'
  cx.font = `900 200px ${face()}`
  const m = cx.measureText(text)
  const tw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, th = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
  const k = Math.min((w * 0.94) / tw, (h * 0.9) / th)
  cx.setTransform(k, 0, 0, k, w / 2, h / 2)
  cx.fillText(text, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
  return cv
}
const asTexture = (cv: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}
/** Re-runs once the web font is ready, so canvas text is never drawn in a fallback face. */
export const fontReady = () => document.fonts.load(`900 100px ${face()}`, 'دولاب Dolab').catch(() => [])

function Doors({ width }: { width: number }) {
  const lang = useShop((s) => s.lang)
  const left = useRef<THREE.Group>(null!), right = useRef<THREE.Group>(null!)
  const w = width / 2
  const [ml, mr] = useMemo(() => [0, 1].map(() => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.7 })), [])
  const plain = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#C4EE32', roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 }), [])
  useEffect(() => {
    let live = true
    fontReady().then(() => {
      if (!live) return
      const cw = 2048, ch = Math.round((cw * H) / width), k = Math.min(1, 2400 / ch)
      const cv = wordCanvas(T[lang].brand, Math.round(cw * k), Math.round(ch * k), '#291638', '#D5FF3F')
      ;[ml, mr].forEach((m, i) => {
        m.map?.dispose()
        const t = asTexture(cv); t.repeat.set(0.5, 1); t.offset.set(i * 0.5, 0)
        m.map = t; m.needsUpdate = true
      })
    })
    return () => { live = false }
  }, [lang, width, ml, mr])
  useFrame(() => {
    left.current.rotation.y = -rail.doors * 1.95
    right.current.rotation.y = rail.doors * 1.95
    left.current.visible = right.current.visible = rail.enter < 0.98
  })
  const leaf = (m: THREE.Material, side: 1 | -1) => (
    <>
      <mesh position={[(side * w) / 2, H / 2, 0]} castShadow receiveShadow material={[plain, plain, plain, plain, m, plain]}>
        <boxGeometry args={[w - 0.006, H - 0.02, 0.05]} />
      </mesh>
      <mesh position={[side * (w - 0.055), H / 2, 0.065]} material={chrome} castShadow>
        <capsuleGeometry args={[0.013, Math.min(1.5, H * 0.55), 6, 16]} />
      </mesh>
    </>
  )
  return (
    <>
      <group ref={left} position={[-w, 0.01, 0]}>{leaf(ml, 1)}</group>
      <group ref={right} position={[w, 0.01, 0]}>{leaf(mr, -1)}</group>
    </>
  )
}

function BackWord({ aspect }: { aspect: number }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), [])
  const word = useShop((s) => findProduct(s.active, s.uploads)?.word[s.lang] ?? '')
  const hidden = useShop((s) => !!s.selected)
  const ink = useShop((s) => STAGES[findProduct(s.active, s.uploads)?.stage ?? 'lime'].ink)
  const want = useRef({ o: 0, next: null as THREE.Texture | null })
  const w = Math.min(7, viewWidth(4.75, aspect) * 0.97), h = Math.min(1.75, w * 0.62)
  useEffect(() => {
    let live = true
    // Wait for the rail to settle so a fast flick does not redraw the wall for every piece.
    const id = setTimeout(() => fontReady().then(() => {
      if (!live) return
      want.current.next = asTexture(wordCanvas(word, 1400, Math.round((1400 * h) / w), ink))
    }), 140)
    return () => { live = false; clearTimeout(id) }
  }, [word, ink, w, h])
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-10 * Math.min(dt, 0.05)), n = want.current.next
    const goal = n ? 0 : hidden && aspect < 0.85 ? 0.1 : hidden ? 0.14 : 0.92
    mat.opacity += (goal - mat.opacity) * k
    if (n && (mat.opacity < 0.06 || !mat.map)) { mat.map?.dispose(); mat.map = n; mat.needsUpdate = true; mat.opacity = 0; want.current.next = null }
  })
  return (
    <mesh position={[0, 1.2, BACK + 0.012]} material={mat} receiveShadow>
      <planeGeometry args={[w, h]} />
    </mesh>
  )
}

export function Room({ doorWidth, shadows }: { doorWidth: number; shadows: boolean }) {
  const stage = useShop((s) => STAGES[findProduct(s.active, s.uploads)?.stage ?? 'lime'].wall)
  const aspect = useThree((s) => s.size.width / s.size.height)
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ color: stage, roughness: 0.78, envMapIntensity: 0.35 }), []) // eslint-disable-line react-hooks/exhaustive-deps
  const goal = useMemo(() => new THREE.Color(stage), [stage])
  const outer = useMemo(() => new THREE.MeshStandardMaterial({ color: '#291638', roughness: 0.62 }), [])
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: '#FFFDF4', toneMapped: false }), [])
  const front = useRef<THREE.Group>(null!)
  useFrame((_, dt) => { front.current.visible = rail.enter < 0.98; if (rail.still) wall.color.copy(goal); else wall.color.lerp(goal, 1 - Math.exp(-3.2 * Math.min(dt, 0.05))) })
  const inner = 9.4, jamb = (24 - doorWidth) / 2
  return (
    <group>
      <group ref={front}>
      {/* the room outside */}
      <mesh position={[-(doorWidth + jamb) / 2, 2.5, 0]} material={outer} receiveShadow><boxGeometry args={[jamb, 5, 0.12]} /></mesh>
      <mesh position={[(doorWidth + jamb) / 2, 2.5, 0]} material={outer} receiveShadow><boxGeometry args={[jamb, 5, 0.12]} /></mesh>
      <mesh position={[0, H + 1.2, 0]} material={outer} receiveShadow><boxGeometry args={[doorWidth, 2.4, 0.12]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 4]} receiveShadow>
        <planeGeometry args={[24, 8]} /><meshStandardMaterial color="#FF594D" roughness={0.4} />
      </mesh>
      {/* chrome lining of the opening */}
      <mesh position={[0, H, 0.07]} material={chrome}><boxGeometry args={[doorWidth + 0.06, 0.03, 0.03]} /></mesh>
      <mesh position={[-doorWidth / 2 - 0.015, H / 2, 0.07]} material={chrome}><boxGeometry args={[0.03, H, 0.03]} /></mesh>
      <mesh position={[doorWidth / 2 + 0.015, H / 2, 0.07]} material={chrome}><boxGeometry args={[0.03, H, 0.03]} /></mesh>
      <Doors width={doorWidth} />
      </group>
      {/* inside */}
      <mesh position={[0, 1.8, BACK]} material={wall} receiveShadow={shadows}><planeGeometry args={[inner, 3.6]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, BACK / 2]} material={wall} receiveShadow={shadows}><planeGeometry args={[inner, -BACK]} /></mesh>
      <mesh rotation-x={Math.PI / 2} position={[0, 3.55, BACK / 2]} material={wall}><planeGeometry args={[inner, -BACK]} /></mesh>
      <mesh rotation-y={Math.PI / 2} position={[-inner / 2, 1.8, BACK / 2]} material={wall}><planeGeometry args={[-BACK, 3.6]} /></mesh>
      <mesh rotation-y={-Math.PI / 2} position={[inner / 2, 1.8, BACK / 2]} material={wall}><planeGeometry args={[-BACK, 3.6]} /></mesh>
      <mesh position={[0, 3.35, BACK + 0.05]} material={glow}><boxGeometry args={[inner, 0.025, 0.03]} /></mesh>
      <BackWord aspect={aspect} />
    </group>
  )
}
