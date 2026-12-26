'use client'
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { filterCount, findProduct, selectVisible, useShop } from '@/lib/store'
import { money } from '@/lib/search'
import { T } from '@/lib/i18n'
import { goTo } from '@/scene/rail'
import { Icon, type IconName } from './Icon'

function Tool({ icon, label, badge, on, onClick }: { icon: IconName; label: string; badge?: number; on?: boolean; onClick: () => void }) {
  return (
    <button className="tool" aria-pressed={on} onClick={onClick}>
      <span className="tool__i"><Icon name={icon} />{!!badge && <b>{badge}</b>}</span><span className="tool__t">{label}</span>
    </button>
  )
}

export function TopBar() {
  const { lang, view, set, bag, favs, filters, webgl } = useShop()
  const t = T[lang]
  const go = (v: typeof view) => set({ view: view === v ? (webgl ? 'rail' : 'grid') : v, selected: null })
  return (
    <header className="top">
      <button className="brand" onClick={() => set({ view: webgl ? 'rail' : 'grid', selected: null })}>{t.brand}</button>
      <nav className="tools" aria-label={t.brand}>
        <Tool icon="filter" label={t.filter} badge={filterCount(filters)} onClick={() => set({ panel: 'filter' })} />
        {webgl && <Tool icon={view === 'grid' ? 'hanger' : 'grid'} label={view === 'grid' ? t.rail : t.grid} on={view === 'grid'} onClick={() => go('grid')} />}
        <Tool icon="outfit" label={t.outfit} on={view === 'outfit'} onClick={() => go('outfit')} />
        <Tool icon="heart" label={t.favourites} badge={favs.length} onClick={() => set({ panel: 'favourites' })} />
        <Tool icon="bag" label={t.bag} badge={bag.reduce((n, l) => n + l.qty, 0)} onClick={() => set({ panel: 'bag' })} />
      </nav>
      <div className="side">
        <button className="tool" onClick={() => set({ panel: 'upload' })}><span className="tool__i"><Icon name="plus" /></span><span className="tool__t">{t.addPiece}</span></button>
        <button className="lang" lang={lang === 'ar' ? 'en' : 'ar'} onClick={() => set({ lang: lang === 'ar' ? 'en' : 'ar' })}>{t.other}</button>
      </div>
    </header>
  )
}

export function Hud() {
  const { lang, active, uploads, selected, set } = useShop()
  const list = useShop(selectVisible)
  const t = T[lang], i = Math.max(0, list.findIndex((p) => p.id === active)), p = findProduct(active, uploads)
  const [hint, setHint] = useState(true)
  useEffect(() => { if (i > 0 || selected) setHint(false) }, [i, selected])
  if (!list.length) return (
    <div className="nothing" role="status">
      <p>{useShop.getState().filters.favourites ? t.noFavs : t.none}</p>
      <button className="btn" onClick={() => useShop.getState().setFilters({ text: '', categories: [], tones: [], maxPrice: null, favourites: false })}>{t.clear}</button>
    </div>
  )
  if (!p || selected) return null
  return (
    <div className="hud">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={p.id} className="hud__name" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <h2 aria-live="polite">{p.name[lang]}</h2><p>{money(p.price, lang)}</p>
        </motion.div>
      </AnimatePresence>
      {hint && <p className="hud__hint">{t.hintDrag}</p>}
      <div className="hud__rail">
        <button className="round" onClick={() => goTo(i - 1)} disabled={i === 0} aria-label={t.prev}><Icon name={lang === 'ar' ? 'next' : 'prev'} /></button>
        <div className="ticks" style={{ '--n': list.length, '--i': i } as React.CSSProperties}>
          <input type="range" min={0} max={list.length - 1} value={i} aria-label={t.gridTitle} aria-valuetext={p.name[lang]} onChange={(e) => goTo(+e.target.value)} />
          <div aria-hidden>{list.map((x, k) => <i key={x.id} data-on={k === i || undefined} style={{ '--d': Math.min(4, Math.abs(k - i)) } as React.CSSProperties} />)}</div>
        </div>
        <button className="round" onClick={() => goTo(i + 1)} disabled={i === list.length - 1} aria-label={t.next}><Icon name={lang === 'ar' ? 'prev' : 'next'} /></button>
      </div>
      <button className="btn hud__take" onClick={() => set({ selected: p.id })}>{t.view}</button>
    </div>
  )
}
