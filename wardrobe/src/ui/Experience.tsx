'use client'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import gsap from 'gsap'
import { AnimatePresence, MotionConfig } from 'motion/react'
import { findProduct, selectVisible, useShop } from '@/lib/store'
import { loadPieces, toProduct } from '@/lib/uploads'
import { T } from '@/lib/i18n'
import { STAGES } from '@/lib/types'
import { goTo, rail } from '@/scene/rail'
import { Hud, TopBar } from './Hud'
import { Detail } from './Detail'
import { Panels, Toast } from './Panels'

const Scene = dynamic(() => import('@/scene/Scene'), { ssr: false })
const GridView = dynamic(() => import('./GridView'), { ssr: false })
const Outfit = dynamic(() => import('./Outfit'), { ssr: false })

const hasWebGL = () => {
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}

export function Experience() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    if (!hasWebGL()) useShop.setState({ webgl: false, view: 'grid', opened: true })
    setMounted(true)
    loadPieces().then((d) => { if (d.length) useShop.setState({ uploads: d.reverse().map(toProduct) }) }).catch(() => {})
  }, [])
  return mounted ? <Shop /> : <div className="shop shop--wait" />
}

function Shop() {
  const { lang, opened, view, selected, webgl } = useShop()
  const wall = useShop((s) => STAGES[findProduct(s.active, s.uploads)?.stage ?? 'lime'])
  const t = T[lang]
  const line = useRef<gsap.core.Timeline | null>(null)
  const [ready, setReady] = useState(false)

  useLayoutEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const f = () => { rail.still = mq.matches }
    f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f)
  }, [])

  const onReady = useCallback(() => setReady(true), [])
  useEffect(() => {
    if (!ready || useShop.getState().opened) return
    const done = () => useShop.setState({ opened: true })
    if (rail.still) { rail.doors = 1; rail.enter = 1; done(); return }
    // Keep real time on slow phones: a dropped frame must not make the opening longer.
    gsap.ticker.lagSmoothing(0)
    const tl = gsap.timeline({ onComplete: done })
    tl.to(rail, { doors: 0.07, duration: 0.7, ease: 'power2.out' }, 0.9)
      .to(rail, { doors: 1, duration: 2.6, ease: 'power3.inOut' }, 1.45)
      .to(rail, { enter: 1, duration: 3.1, ease: 'power2.inOut' }, 1.95)
      .call(done, [], 4.3)
    line.current = tl
    return () => { tl.kill() }
  }, [ready])
  const skip = () => { line.current?.progress(1); if (!line.current) { rail.doors = rail.enter = 1; useShop.setState({ opened: true }) } }

  const inScene = view === 'rail' && webgl
  return (
    <MotionConfig reducedMotion="user">
      <div className="shop" data-view={view} data-open={opened || undefined} data-selected={selected ? '' : undefined}
        style={{ '--wall': view === 'rail' ? wall.wall : '#F5F2E9', '--ink': view === 'rail' ? wall.ink : '#291638' } as React.CSSProperties}>
        <h1 className="sr">{t.brand}</h1>
        {webgl && <Stage paused={view !== 'rail'}><Scene paused={view !== 'rail'} onReady={onReady} /></Stage>}
        {!opened && (
          <div className="opening">
            <p className="sr" role="status">{ready ? t.opening : t.loading}</p>
            {!ready && <span className="opening__bar" aria-hidden />}
            <button className="btn btn--ghost" onClick={skip}>{t.skip}</button>
          </div>
        )}
        {opened && <TopBar />}
        {opened && inScene && <Hud />}
        <AnimatePresence>{opened && inScene && selected && <Detail key={selected} id={selected} />}</AnimatePresence>
        <AnimatePresence>
          {view === 'grid' && <GridView key="grid" />}
          {view === 'outfit' && <Outfit key="outfit" />}
        </AnimatePresence>
        <Panels />
        <Toast />
      </div>
    </MotionConfig>
  )
}

/** Owns every gesture on the wardrobe: drag, flick, wheel, arrow keys and pointer parallax. */
function Stage({ paused, children }: { paused: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current!
    let id = -1, x0 = 0, y0 = 0, last = 0, lastT = 0, speed = 0, start = 0, wheel = 0
    const live = () => { const s = useShop.getState(); return s.opened && s.view === 'rail' }
    const dir = () => (useShop.getState().lang === 'ar' ? 1 : -1)
    const perPiece = () => Math.min(190, Math.max(105, el.clientWidth * 0.2))
    const down = (e: PointerEvent) => {
      if (!live() || !e.isPrimary || e.button) return
      id = e.pointerId; x0 = last = e.clientX; y0 = e.clientY; lastT = e.timeStamp; speed = 0; start = rail.pos; rail.moved = 0
    }
    const move = (e: PointerEvent) => {
      rail.pointer.x = (e.clientX / innerWidth) * 2 - 1; rail.pointer.y = 1 - (e.clientY / innerHeight) * 2
      if (e.pointerId !== id) return
      const dx = e.clientX - x0
      rail.moved = Math.max(rail.moved, Math.hypot(dx, e.clientY - y0))
      if (!rail.dragging) {
        if (Math.abs(dx) < 7) return
        rail.dragging = true; el.setPointerCapture(id); el.dataset.drag = '1'
        if (useShop.getState().selected) useShop.setState({ selected: null })
      }
      const dt = Math.max(1, e.timeStamp - lastT)
      speed = speed * 0.6 + ((e.clientX - last) / dt) * 0.4; last = e.clientX; lastT = e.timeStamp
      let p = start + (dir() * dx) / perPiece()
      const end = rail.count - 1
      if (p < 0) p *= 0.3; if (p > end) p = end + (p - end) * 0.3 // the rail resists past either end
      rail.vel = ((p - rail.pos) / dt) * 1000; rail.pos = p
    }
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      id = -1; delete el.dataset.drag
      if (!rail.dragging) return
      rail.dragging = false
      const stale = e.timeStamp - lastT > 90
      const v = stale ? 0 : (dir() * speed * 1000) / perPiece()
      rail.vel = Math.max(-16, Math.min(16, v))
      let to = Math.round(rail.pos + v * 0.24)
      if (to === Math.round(start) && Math.abs(v) > 1.6) to += Math.sign(v)
      goTo(to)
    }
    const onWheel = (e: WheelEvent) => {
      if (!live() || e.ctrlKey) return
      e.preventDefault()
      if (useShop.getState().selected) useShop.setState({ selected: null })
      const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY)
      wheel += sideways ? -dir() * e.deltaX : e.deltaY
      const n = Math.trunc(wheel / 60)
      if (n) { wheel -= n * 60; goTo(Math.round(rail.target) + Math.max(-3, Math.min(3, n))) }
    }
    const key = (e: KeyboardEvent) => {
      const s = useShop.getState()
      if (!live() || s.panel || (e.target as HTMLElement).closest('input,select,textarea,[role=radiogroup],dialog')) return
      const step = e.key === 'ArrowLeft' ? dir() : e.key === 'ArrowRight' ? -dir() : 0
      if (step) {
        e.preventDefault(); goTo(Math.round(rail.target) + step)
        if (s.selected) { const p = selectVisible(s)[Math.round(rail.target)]; if (p) s.set({ selected: p.id, active: p.id }) }
      } else if (e.key === 'Escape' && s.selected) s.set({ selected: null })
      else if (e.key === 'Enter' && !s.selected && !(e.target as HTMLElement).closest('button,a')) s.set({ selected: s.active })
    }
    el.addEventListener('pointerdown', down); addEventListener('pointermove', move)
    addEventListener('pointerup', up); addEventListener('pointercancel', up)
    el.addEventListener('wheel', onWheel, { passive: false }); addEventListener('keydown', key)
    return () => {
      el.removeEventListener('pointerdown', down); removeEventListener('pointermove', move)
      removeEventListener('pointerup', up); removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', onWheel); removeEventListener('keydown', key)
    }
  }, [])
  return <div ref={ref} className="stage" aria-hidden inert={paused}>{children}</div>
}
