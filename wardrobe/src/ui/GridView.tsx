'use client'
import { useEffect, useRef } from 'react'
import { motion } from 'motion/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { useGSAP } from '@gsap/react'
import { src } from '@/lib/products'
import { selectVisible, useShop } from '@/lib/store'
import { NO_FILTERS, money } from '@/lib/search'
import { T, TONE } from '@/lib/i18n'
import { STAGES } from '@/lib/types'
import { rail } from '@/scene/rail'
import { Icon } from './Icon'
import { openPiece } from './Panels'

gsap.registerPlugin(ScrollTrigger, useGSAP)

export default function GridView() {
  const { lang, favs, colours, filters, toggleFav, setColour, set, setFilters, webgl } = useShop()
  const list = useShop(selectVisible), t = T[lang]
  const box = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (rail.still) return
    const lenis = new Lenis({ wrapper: box.current!, content: inner.current!, lerp: 0.11 })
    lenis.on('scroll', ScrollTrigger.update)
    const f = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(f)
    return () => { gsap.ticker.remove(f); lenis.destroy() }
  }, [])

  // Each garment drifts inside its colour block as the page scrolls past it.
  useGSAP(() => {
    if (rail.still) return
    gsap.utils.toArray<HTMLElement>('.cell__img').forEach((el) => {
      gsap.fromTo(el, { yPercent: 5 }, { yPercent: -5, ease: 'none', scrollTrigger: { trigger: el.parentElement, scroller: box.current, scrub: true } })
    })
    gsap.to('.gridv__t', { yPercent: 45, ease: 'none', scrollTrigger: { trigger: '.gridv__t', scroller: box.current, start: 'top top', end: 'bottom top', scrub: true } })
  }, { scope: box, dependencies: [list, lang], revertOnUpdate: true })

  return (
    <motion.main ref={box} className="gridv" initial={{ clipPath: 'inset(100% 0 0 0)' }} animate={{ clipPath: 'inset(0% 0 0 0)' }} exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: 0.7, ease: [0.7, 0, 0.2, 1] }}>
      <div ref={inner}>
        <h2 className="gridv__t">{t.gridTitle}</h2>
        {!list.length && <div className="blank"><p>{filters.favourites ? t.noFavs : t.none}</p><button className="btn" onClick={() => setFilters(NO_FILTERS)}>{t.clear}</button></div>}
        <ul className="cells">
          {list.map((p) => {
            const ci = Math.min(colours[p.id] ?? 0, p.colours.length - 1), fav = favs.includes(p.id), s = STAGES[p.stage]
            return (
              <li key={p.id} className="cell" data-shape={p.px[0] > p.px[1] ? 'wide' : p.px[1] / p.px[0] > 2 ? 'tall' : undefined}>
                <button className="cell__b" style={{ background: s.wall }} onClick={() => openPiece(p.id, webgl, set)} aria-label={`${t.view}: ${p.name[lang]}`}>
                  <img className="cell__img" src={src(p.colours[ci], 'm')} alt="" width={p.px[0]} height={p.px[1]} loading="lazy" decoding="async" />
                </button>
                <button className="round cell__f" aria-pressed={fav} aria-label={`${fav ? t.unfav : t.fav}: ${p.name[lang]}`} style={{ color: s.ink }} onClick={() => toggleFav(p.id)}><Icon name="heart" fill={fav} /></button>
                <div className="cell__m"><h3>{p.name[lang]}</h3><p>{money(p.price, lang)}</p>
                  {p.colours.length > 1 && <div className="dots">{p.colours.map((c, k) => <button key={c.file} aria-pressed={k === ci} aria-label={`${p.name[lang]}: ${TONE[c.id][lang]}`} style={{ '--c': c.hex } as React.CSSProperties} onClick={() => setColour(p.id, k)} />)}</div>}
                </div>
              </li>
            )
          })}
        </ul>
        <footer><button className="link" onClick={() => set({ panel: 'credits' })}>{t.credits}</button></footer>
      </div>
    </motion.main>
  )
}
