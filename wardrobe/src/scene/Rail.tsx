'use client'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { PRODUCTS, src } from '@/lib/products'
import { selectVisible, useShop } from '@/lib/store'
import type { Product } from '@/lib/types'
import { clothDepth, clothMaterial, makeUniforms } from './cloth'
import { Hanger, chrome } from './Hanger'
import { RAIL_Y, RAIL_Z, framing, rail } from './rail'
import { fetchTexture, peek, volumeOf } from './textures'

const REACH = 9

/** What the per-frame loop needs from each hanging piece. */
interface Body {
  root: THREE.Group; swing: THREE.Group
  slot: number; lift: number; x: number; vx: number; angle: number; spin: number; lag: number; lagV: number
  u: ReturnType<typeof makeUniforms>
}
const bodies = new Map<string, Body>()

function Piece({ p, near, shadows }: { p: Product; near: boolean; shadows: boolean }) {
  const root = useRef<THREE.Group>(null!), swing = useRef<THREE.Group>(null!)
  const gl = useThree((s) => s.gl)
  const ci = useShop((s) => s.colours[p.id] ?? 0)
  const chosen = useShop((s) => s.selected === p.id)
  const h = p.height, w = (h * p.px[0]) / p.px[1]
  const { u, mat, depth } = useMemo(() => {
    const flat = p.hang === 'tray'
    const u = makeUniforms(w, h, flat ? 0.05 : Math.min(0.13, w * 0.16), PRODUCTS.indexOf(p) * 1.7)
    if (flat) u.uBreeze.value = 0
    return { u, mat: clothMaterial(u), depth: clothDepth(u) }
  }, [p, w, h])

  useEffect(() => {
    const b: Body = { root: root.current, swing: swing.current, slot: NaN, lift: 0, x: 0, vx: 0, angle: 0, spin: 0, lag: 0, lagV: 0, u }
    bodies.set(p.id, b)
    return () => { bodies.delete(p.id); mat.dispose(); depth.dispose() }
  }, [p.id, u, mat, depth])

  // Small photo first, sharp one when the piece comes near, full size once it is taken out.
  useEffect(() => {
    if (!near) return
    let live = true
    const col = p.colours[Math.min(ci, p.colours.length - 1)]
    const show = (size: 's' | 'm' | 'l') => {
      const url = src(col, size)
      return fetchTexture(url, gl).then((t) => {
        if (!live) return
        peek(url)
        mat.map = t; mat.bumpMap = t; depth.map = t
        u.uVolume.value = volumeOf(p.id, t)
        mat.needsUpdate = true; depth.needsUpdate = true
        swing.current.visible = true
      }).catch(() => {})
    }
    const first = peek(src(col, 'm')) ? show('m') : show('s').then(() => { if (live) return show('m') })
    if (chosen) first.then(() => { if (live) return show('l') })
    return () => { live = false }
  }, [p, ci, near, chosen, gl, mat, depth, u])

  const top = p.hang === 'tray' ? -0.86 + h : p.hang === 'shoulder' ? -0.075 : -0.128
  return (
    <group ref={root}>
      <group ref={swing} visible={false}>
        <Hanger type={p.hang} width={w} />
        <mesh position={[0, top - h / 2, 0.012]} material={mat} customDepthMaterial={depth} castShadow={shadows} receiveShadow={shadows}
          onClick={(e) => {
            if (rail.moved > 7) return
            e.stopPropagation()
            const s = useShop.getState()
            if (s.selected) { if (s.selected !== p.id) s.set({ selected: null }); return }
            s.set({ selected: p.id, active: p.id })
          }}
          onPointerOver={() => { document.body.dataset.over = '1' }} onPointerOut={() => { delete document.body.dataset.over }}>
          <planeGeometry args={[w, h, 30, 42]} />
        </mesh>
      </group>
    </group>
  )
}

const ease = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))

export function Rail({ shadows }: { shadows: boolean }) {
  const uploads = useShop((s) => s.uploads)
  const list = useShop(selectVisible)
  const active = useShop((s) => s.active)
  const all = useMemo(() => [...uploads, ...PRODUCTS], [uploads])
  const slots = useMemo(() => new Map(list.map((p, i) => [p.id, i])), [list])
  const here = slots.get(active) ?? 0
  const focus = useRef(0)
  const lead = useRef<string | null>(null)

  // Anything that changes the active piece from outside (arrows, filters, grid) moves the rail to it.
  useEffect(() => {
    rail.count = Math.max(1, list.length)
    if (!rail.dragging && Math.round(rail.target) !== here) rail.target = here
  }, [here, list])

  useFrame((state, raw) => {
    const dt = Math.min(raw, 1 / 30), t = state.clock.elapsedTime
    const s = useShop.getState(), dir = s.lang === 'ar' ? -1 : 1
    const aspect = state.size.width / state.size.height, tall = aspect < 0.85
    if (s.selected) lead.current = s.selected
    focus.current = rail.still ? (s.selected ? 1 : 0) : ease(focus.current, s.selected ? 1 : 0, 4.2, dt)
    const f = focus.current, fs = f * f * (3 - 2 * f)

    if (!rail.dragging) {
      if (rail.still) { rail.pos = rail.target; rail.vel = 0 }
      else {
        // Critically damped spring towards the resting piece.
        rail.vel += ((rail.target - rail.pos) * 46 - rail.vel * 12.5) * dt
        rail.pos += rail.vel * dt
      }
    }
    const at = Math.max(0, Math.min(rail.count - 1, Math.round(rail.pos)))
    const front = list[at]
    if (front && front.id !== s.active && (rail.dragging || Math.abs(rail.target - rail.pos) < 0.45)) s.set({ active: front.id })

    const gap = tall ? 0.56 : 0.74, step = tall ? 0.27 : 0.31
    for (const p of all) {
      const b = bodies.get(p.id)
      if (!b) continue
      const slot = slots.get(p.id), gone = slot === undefined
      if (Number.isNaN(b.slot)) { b.slot = slot ?? 0; b.lift = gone ? 1 : 0; b.x = NaN }
      if (!gone) b.slot = b.lift > 0.95 || rail.still ? slot : ease(b.slot, slot, 7, dt)
      b.lift = rail.still ? (gone ? 1 : 0) : ease(b.lift, gone ? 1 : 0, 5, dt)
      const d = b.slot - rail.pos, ad = Math.abs(d), sg = Math.sign(d)
      b.root.visible = ad < REACH && b.lift < 0.97
      if (!b.root.visible) { b.x = NaN; continue }

      const n = Math.min(ad, 1), turn = n * n * (3 - 2 * n)
      const isLead = p.id === lead.current
      let x = sg * (ad < 1 ? ad * gap : gap + (ad - 1) * step) * dir
      let z = -0.16 * turn, ry = -sg * dir * turn * 1.02
      if (isLead) {
        const spot = framing(p, aspect, tall)
        x = THREE.MathUtils.lerp(x, dir * spot.x, fs)
        z += fs * spot.z
        ry = THREE.MathUtils.lerp(ry, rail.pointer.x * 0.32, fs)
      } else if (f > 0.001) {
        // Pieces on the side of the details step right out of the frame.
        x += (sg || 1) * dir * fs * (tall ? 0.8 : sg < 0 ? 3.2 : 1)
        z -= fs * 0.25
      }

      // Pendulum: the hook follows the rail, the cloth is left behind and swings back.
      if (Number.isNaN(b.x)) { b.x = x; b.vx = 0 }
      const vx = (x - b.x) / Math.max(dt, 1e-3), ax = THREE.MathUtils.clamp((vx - b.vx) / Math.max(dt, 1e-3), -26, 26)
      b.x = x; b.vx = vx
      if (!rail.still) {
        const len = 0.45 + p.height * 0.5
        b.spin += ((-9.8 / len) * b.angle - 1.9 * b.spin - ax * 0.34) * dt
        b.angle = THREE.MathUtils.clamp(b.angle + b.spin * dt, -0.42, 0.42)
        b.lagV += ((b.angle - b.lag) * 60 - b.lagV * 5) * dt
        b.lag += b.lagV * dt
      }
      const face = Math.cos(ry)
      b.root.position.set(x, RAIL_Y + b.lift * b.lift * 2.4, RAIL_Z + z)
      b.root.rotation.y = ry
      b.swing.rotation.z = b.angle * face
      b.swing.rotation.x = -b.angle * Math.sin(ry)
      if (p.hang !== 'tray') {
        b.u.uSway.value = THREE.MathUtils.clamp((b.lag - b.angle) * 1.1 + b.angle * 0.35, -0.3, 0.3) * face
        b.u.uTwist.value = THREE.MathUtils.clamp(b.vx * 0.09, -0.3, 0.3)
        b.u.uTime.value = t + slotSeed(p.id)
        b.u.uBreeze.value = rail.still ? 0 : 1
      }
    }
  })

  return (
    <group>
      <mesh position={[0, RAIL_Y, RAIL_Z]} rotation-z={Math.PI / 2} material={chrome} castShadow={shadows}>
        <cylinderGeometry args={[0.018, 0.018, 9, 20]} />
      </mesh>
      {all.map((p) => {
        const i = slots.get(p.id)
        return <Piece key={p.id} p={p} shadows={shadows} near={i !== undefined && Math.abs(i - here) <= 7} />
      })}
    </group>
  )
}
const seeds = new Map<string, number>()
const slotSeed = (id: string) => {
  let v = seeds.get(id)
  if (v === undefined) seeds.set(id, (v = [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 17))
  return v
}
