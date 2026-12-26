'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { PRODUCTS, src } from '@/lib/products'
import { findProduct, useShop, type Look } from '@/lib/store'
import { money } from '@/lib/search'
import { SLOT, T } from '@/lib/i18n'
import type { Product, Slot } from '@/lib/types'
import { Icon } from './Icon'

const SLOTS: Slot[] = ['outer', 'dress', 'top', 'bottom', 'shoes', 'extra']
// Board is 150 x 185 cm. Pieces keep their real size relative to each other, laid out like a flat-lay.
const BW = 150, BH = 185
function place(p: Product, look: Look) {
  const small = p.slot === 'shoes' ? 78 : p.hang === 'tray' ? 62 : p.category === 'accessories' ? 72 : 100
  const h = p.height * small, w = (h * p.px[0]) / p.px[1]
  const spot = {
    outer: { x: 47, y: 12, z: 2 }, dress: { x: 98, y: 16, z: 3 }, top: { x: 100, y: 14, z: 5 }, bottom: { x: 102, y: look.top ? 64 : 48, z: 4 },
    shoes: { x: 42, y: 148, z: 6 }, extra: p.hang === 'tray' ? { x: 128, y: 2, z: 7 } : { x: 132, y: 58, z: 7 },
  }[p.slot]
  return { w, h, left: spot.x - w / 2, top: Math.min(spot.y, BH - h - 2), z: spot.z }
}

export default function Outfit() {
  const { lang, look, looks, uploads, set, say, wear, addLine } = useShop()
  const t = T[lang], board = useRef<HTMLDivElement>(null)
  const [front, setFront] = useState<{ id: string; z: number }>({ id: '', z: 10 })
  const [round, setRound] = useState(0)
  const all = useMemo(() => [...uploads, ...PRODUCTS], [uploads])
  const worn = SLOTS.flatMap((s) => { const k = look[s], p = k && findProduct(k.id, uploads); return p ? [{ p, c: Math.min(k.colour, p.colours.length - 1) }] : [] })
  const total = worn.reduce((n, { p }) => n + p.price, 0)

  const step = (slot: Slot, d: number) => {
    const opts = all.filter((p) => p.slot === slot).flatMap((p) => p.colours.map((_, c) => ({ p, c })))
    const cur = look[slot], at = cur ? opts.findIndex((o) => o.p.id === cur.id && o.c === cur.colour) : -1
    const n = cur ? at + d : d > 0 ? 0 : opts.length - 1
    if (n < 0 || n >= opts.length) { const next = { ...look }; delete next[slot]; set({ look: next }) } else wear(opts[n].p, opts[n].c)
  }
  const suggest = () => {
    const any = (slot: Slot, avoid: string[] = []) => {
      const o = all.filter((p) => p.slot === slot).flatMap((p) => p.colours.map((c, colour) => ({ id: p.id, colour, tone: c.id })))
      const free = o.filter((x) => !avoid.includes(x.tone)), from = free.length ? free : o
      return from[Math.floor(Math.random() * from.length)]
    }
    // One loud colour at a time: later pieces avoid the colours already chosen.
    const outer = any('outer'), used = [outer.tone] as string[], next: Look = { outer }
    if (Math.random() < 0.45) { const d = any('dress', used); next.dress = d; used.push(d.tone) }
    else { const b = any('bottom', used); used.push(b.tone); next.top = any('top', used); next.bottom = b }
    next.shoes = any('shoes', used); next.extra = any('extra', used)
    for (const k of Object.keys(next) as Slot[]) next[k] = { id: next[k]!.id, colour: next[k]!.colour }
    set({ look: next }); setRound((r) => r + 1)
  }
  useEffect(() => { if (!Object.keys(look).length) suggest() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.main className="fit" initial={{ clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }} exit={{ clipPath: 'inset(100% 0 0 0)' }} transition={{ duration: 0.7, ease: [0.7, 0, 0.2, 1] }}>
      <div className="fit__board" ref={board}>
        <div className="fit__sheet">
          <AnimatePresence>
            {worn.map(({ p, c }) => {
              const b = place(p, look)
              return (
                <motion.img key={`${p.id}-${round}`} src={src(p.colours[c], 'm')} alt={p.name[lang]} draggable={false} className="fit__p"
                  style={{ width: `${(b.w / BW) * 100}%`, left: `${(b.left / BW) * 100}%`, top: `${(b.top / BH) * 100}%`, zIndex: front.id === p.id ? front.z : b.z }}
                  drag dragMomentum={false} dragConstraints={board} dragElastic={0.08} whileDrag={{ scale: 1.04, rotate: 2 }} onPointerDown={() => setFront((f) => ({ id: p.id, z: f.z + 1 }))}
                  initial={{ opacity: 0, y: -60, rotate: -4 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: 60 }} transition={{ type: 'spring', stiffness: 190, damping: 20 }} />
              )
            })}
          </AnimatePresence>
        </div>
      </div>
      <section className="fit__side">
        <h2>{t.outfitTitle}</h2><p>{t.outfitHint}</p>
        <ul>
          {SLOTS.map((s) => {
            const k = look[s], p = k && findProduct(k.id, uploads)
            return (
              <li key={s}>
                <button className="round" aria-label={`${t.prev}: ${SLOT[s][lang]}`} onClick={() => step(s, -1)}><Icon name={lang === 'ar' ? 'next' : 'prev'} /></button>
                <div><span>{SLOT[s][lang]}</span><b>{p ? p.name[lang] : t.empty}</b></div>
                <button className="round" aria-label={`${t.next}: ${SLOT[s][lang]}`} onClick={() => step(s, 1)}><Icon name={lang === 'ar' ? 'prev' : 'next'} /></button>
              </li>
            )
          })}
        </ul>
        <p className="total"><span>{t.total}</span><b>{money(total, lang)}</b></p>
        <div className="row">
          <button className="btn btn--big" disabled={!worn.length} onClick={() => { worn.forEach(({ p, c }) => addLine(p.id, c, p.sizes[Math.floor((p.sizes.length - 1) / 2)])); say(t.lookAdded) }}>{t.addLook}</button>
          <button className="btn btn--line" onClick={suggest}><Icon name="shuffle" />{t.shuffle}</button>
          <button className="btn btn--line" disabled={!worn.length} onClick={() => { set({ looks: [look, ...looks].slice(0, 6) }); say(t.saved) }}>{t.saveLook}</button>
        </div>
        {!!looks.length && <><h3>{t.looks}</h3><div className="saved">
          {looks.map((l, i) => {
            const ps = SLOTS.flatMap((s) => { const k = l[s], p = k && findProduct(k.id, uploads); return p ? [{ p, c: k.colour }] : [] })
            return <span key={i}><button onClick={() => { set({ look: l }); setRound((r) => r + 1) }} aria-label={ps.map(({ p }) => p.name[lang]).join('، ')}>{ps.slice(0, 4).map(({ p, c }) => <img key={p.id} src={src(p.colours[c] ?? p.colours[0], 's')} alt="" />)}</button><button className="link" onClick={() => set({ looks: looks.filter((_, k) => k !== i) })}>{t.remove}</button></span>
          })}
        </div></>}
      </section>
    </motion.main>
  )
}
