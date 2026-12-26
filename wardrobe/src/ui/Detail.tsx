'use client'
import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { findProduct, selectVisible, useShop } from '@/lib/store'
import { money } from '@/lib/search'
import { deletePiece } from '@/lib/uploads'
import { T, TONE } from '@/lib/i18n'
import { Icon } from './Icon'

/** Arrow keys move between options, as people expect from radio buttons. */
export function Options<V extends string | number>({ label, items, value, onPick, className, render }: {
  label: string; items: { v: V; name: string; hex?: string }[]; value: V | null; onPick: (v: V) => void; className: string; render?: (i: { v: V; name: string; hex?: string }) => React.ReactNode
}) {
  const at = items.findIndex((i) => i.v === value)
  return (
    <div role="radiogroup" aria-label={label} className={className} onKeyDown={(e) => {
      const rtl = document.documentElement.dir === 'rtl'
      const d = e.key === 'ArrowDown' || e.key === (rtl ? 'ArrowLeft' : 'ArrowRight') ? 1 : e.key === 'ArrowUp' || e.key === (rtl ? 'ArrowRight' : 'ArrowLeft') ? -1 : 0
      if (!d) return
      e.preventDefault(); e.stopPropagation()
      const n = (Math.max(0, at) + d + items.length) % items.length
      onPick(items[n].v); (e.currentTarget.children[n] as HTMLElement).focus()
    }}>
      {items.map((i, k) => (
        <button key={i.v} role="radio" aria-checked={i.v === value} aria-label={i.name} tabIndex={k === Math.max(0, at) ? 0 : -1} style={i.hex ? ({ '--c': i.hex } as React.CSSProperties) : undefined} onClick={() => onPick(i.v)}>
          {render ? render(i) : i.name}
        </button>
      ))}
    </div>
  )
}

export function Detail({ id }: { id: string }) {
  const { lang, uploads, favs, colours, set, say, toggleFav, addLine, setColour, wear } = useShop()
  const list = useShop(selectVisible)
  const p = findProduct(id, uploads), t = T[lang]
  const [size, setSize] = useState<string | null>(p && p.sizes.length === 1 ? p.sizes[0] : null)
  const [ask, setAsk] = useState(false)
  const box = useRef<HTMLElement>(null)
  useEffect(() => { box.current?.focus({ preventScroll: true }) }, [])
  if (!p) return null
  const ci = Math.min(colours[p.id] ?? 0, p.colours.length - 1), i = list.findIndex((x) => x.id === p.id)
  const move = (d: number) => { const n = list[i + d]; if (n) set({ selected: n.id, active: n.id }) }
  const fav = favs.includes(p.id)
  const x = lang === 'ar' ? 40 : -40
  return (
    <motion.section ref={box} tabIndex={-1} className="detail" aria-label={p.name[lang]}
      initial={{ opacity: 0, x }} animate={{ opacity: 1, x: 0, transition: { delay: 0.22, duration: 0.55, ease: [0.16, 1, 0.3, 1] } }} exit={{ opacity: 0, transition: { duration: 0.16 } }}>
      <div className="detail__nav">
        <button className="btn btn--line" onClick={() => set({ selected: null })}><Icon name="hanger" />{t.back}</button>
        <button className="round" onClick={() => move(-1)} disabled={i <= 0} aria-label={t.prev}><Icon name={lang === 'ar' ? 'next' : 'prev'} /></button>
        <button className="round" onClick={() => move(1)} disabled={i >= list.length - 1} aria-label={t.next}><Icon name={lang === 'ar' ? 'prev' : 'next'} /></button>
      </div>
      <h2>{p.name[lang]}</h2>
      <p className="detail__price">{money(p.price, lang)}</p>
      {p.note[lang] && <p className="detail__note">{p.note[lang]}<br />{p.fabric[lang]}</p>}
      <p className="detail__l">{t.colour}: <b>{TONE[p.colours[ci].id][lang]}</b></p>
      <Options className="swatches" label={t.colour} value={ci} onPick={(v) => setColour(p.id, v)} items={p.colours.map((c, k) => ({ v: k, name: TONE[c.id][lang], hex: c.hex }))} render={() => null} />
      <p className="detail__l" data-ask={ask || undefined}>{ask && !size ? t.pickSize : t.size}</p>
      <Options className="sizes" label={t.size} value={size} onPick={(v) => { setSize(v); setAsk(false) }} items={p.sizes.map((s) => ({ v: s, name: s === 'OS' ? t.oneSize : s }))} />
      <div className="detail__go">
        <button className="btn btn--big" onClick={() => {
          if (!size) { setAsk(true); box.current?.querySelector<HTMLElement>('.sizes button')?.focus(); return }
          addLine(p.id, ci, size); say(t.added)
        }}>{t.add}</button>
        <motion.button whileTap={{ scale: 0.82 }} className="round round--big" aria-pressed={fav} aria-label={fav ? t.unfav : t.fav} onClick={() => toggleFav(p.id)}><Icon name="heart" fill={fav} /></motion.button>
      </div>
      <div className="detail__more">
        <button className="btn btn--line" onClick={() => set({ panel: 'zoom' })}><Icon name="zoom" />{t.zoom}</button>
        <button className="btn btn--line" onClick={() => { wear(p, ci); say(t.wearing) }}><Icon name="outfit" />{t.wear}</button>
        {p.uploaded && <button className="btn btn--line" onClick={() => {
          deletePiece(p.id).catch(() => {})
          useShop.setState((s) => ({
            selected: null, uploads: s.uploads.filter((u) => u.id !== p.id), bag: s.bag.filter((l) => l.id !== p.id), favs: s.favs.filter((f) => f !== p.id),
            look: Object.fromEntries(Object.entries(s.look).filter(([, v]) => v.id !== p.id)),
            active: (list[i + 1] ?? list[i - 1])?.id ?? s.active,
          }))
        }}><Icon name="trash" />{t.upDelete}</button>}
      </div>
    </motion.section>
  )
}
