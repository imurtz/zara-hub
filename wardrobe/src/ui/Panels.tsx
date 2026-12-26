'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { PRODUCTS, src } from '@/lib/products'
import { findProduct, selectVisible, useShop } from '@/lib/store'
import { NO_FILTERS, money, parseQuery } from '@/lib/search'
import { prepare, savePiece, toProduct, type Draft, type Prepared } from '@/lib/uploads'
import { CATEGORY, T, TONE } from '@/lib/i18n'
import { TONE_HEX, type Category, type Tone } from '@/lib/types'
import { Icon } from './Icon'

/** Native modal: the browser handles focus, Escape and blocking the page behind. */
function Drawer({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { lang, set } = useShop()
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return (
    <dialog ref={ref} className={`drawer ${className}`} aria-label={title} onCancel={(e) => { e.preventDefault(); set({ panel: null }) }} onClick={(e) => { if (e.target === ref.current) set({ panel: null }) }}>
      <div className="drawer__in">
        <header><h2>{title}</h2><button className="round" onClick={() => set({ panel: null })} aria-label={T[lang].close}><Icon name="close" /></button></header>
        {children}
      </div>
    </dialog>
  )
}

export function Panels() {
  const panel = useShop((s) => s.panel)
  if (panel === 'filter') return <FilterPanel />
  if (panel === 'bag') return <BagPanel />
  if (panel === 'favourites') return <FavPanel />
  if (panel === 'upload') return <UploadPanel />
  if (panel === 'zoom') return <ZoomPanel />
  if (panel === 'credits') return <CreditsPanel />
  return null
}

/** CC BY 4.0 requires this credit for as long as the accessory photos are used. */
function CreditsPanel() {
  const t = T[useShop((s) => s.lang)]
  return (
    <Drawer title={t.credits}>
      <div className="stack">
        <p lang="ar" dir="rtl">صور الملابس من معهد الأزياء في متحف المتروبوليتان للفنون برخصة CC0، وصور الأحذية والحقيبة والنظارات والأوشحة من Amazon Berkeley Objects برخصة CC BY 4.0. أُزيلت الخلفيات، وأُنشئت بعض الألوان الإضافية رقميًا.</p>
        <p lang="en" dir="ltr">Garments: The Metropolitan Museum of Art, The Costume Institute, Open Access, <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0</a>.</p>
        <p lang="en" dir="ltr">Shoes, bag, sunglasses and scarves: Amazon Berkeley Objects (c) Amazon.com, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Dataset by Matthieu Guillaumin, Thomas Dideriksen, Kenan Deng, Himanshu Arora, Jasmine Collins and Jitendra Malik.</p>
        <p lang="en" dir="ltr">Changes: backgrounds removed, some colourways produced digitally. No endorsement by the museum, Amazon or the authors is implied.</p>
      </div>
    </Drawer>
  )
}

const flip = <V,>(a: V[], v: V) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v])

function FilterPanel() {
  const { lang, filters, setFilters, set } = useShop()
  const n = useShop(selectVisible).length, t = T[lang]
  const [q, setQ] = useState(filters.text)
  const top = Math.max(...PRODUCTS.map((p) => p.price))
  const search = (text: string) => {
    setQ(text)
    const r = parseQuery(text)
    setFilters(text.trim() ? r : { ...r, categories: [], tones: [], maxPrice: null })
  }
  return (
    <Drawer title={t.filter}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); set({ panel: null, ...(useShop.getState().view === 'outfit' ? { view: 'grid' as const } : {}) }) }}>
        <label className="search"><Icon name="search" /><span className="sr">{t.search}</span><input type="search" value={q} placeholder={t.searchHint} onChange={(e) => search(e.target.value)} /></label>
        <fieldset><legend>{t.type}</legend><div className="chips">
          {(Object.keys(CATEGORY) as Category[]).map((c) => <button type="button" key={c} aria-pressed={filters.categories.includes(c)} onClick={() => setFilters({ categories: flip(filters.categories, c) })}>{CATEGORY[c][lang]}</button>)}
        </div></fieldset>
        <fieldset><legend>{t.colour}</legend><div className="tones">
          {(Object.keys(TONE) as Tone[]).map((c) => <button type="button" key={c} aria-pressed={filters.tones.includes(c)} style={{ '--c': TONE_HEX[c] } as React.CSSProperties} onClick={() => setFilters({ tones: flip(filters.tones, c) })}><i />{TONE[c][lang]}</button>)}
        </div></fieldset>
        <label className="price"><span>{t.price}</span><output>{filters.maxPrice == null ? t.any : money(filters.maxPrice, lang)}</output>
          <input type="range" min={200} max={Math.ceil(top / 100) * 100} step={100} value={filters.maxPrice ?? Math.ceil(top / 100) * 100} onChange={(e) => { const v = +e.target.value; setFilters({ maxPrice: v >= top ? null : v }) }} /></label>
        <label className="check"><input type="checkbox" checked={filters.favourites} onChange={(e) => setFilters({ favourites: e.target.checked })} />{t.favourites}</label>
        {n === 0 && <p role="status">{filters.favourites ? t.noFavs : t.none}</p>}
        <div className="row"><button className="btn btn--big" disabled={!n}>{t.show} ({n})</button><button type="button" className="btn btn--line" onClick={() => { setQ(''); setFilters(NO_FILTERS) }}>{t.clear}</button></div>
      </form>
    </Drawer>
  )
}

function BagPanel() {
  const { lang, bag, uploads, setLine, removeLine, say } = useShop()
  const t = T[lang]
  const lines = bag.map((l, i) => ({ l, i, p: findProduct(l.id, uploads) })).filter((x) => x.p)
  const total = lines.reduce((s, { l, p }) => s + p!.price * l.qty, 0)
  const copy = async () => {
    const text = [...lines.map(({ l, p }) => `${l.qty} × ${p!.name[lang]}، ${TONE[p!.colours[l.colour]?.id ?? p!.colours[0].id][lang]}، ${l.size === 'OS' ? t.oneSize : l.size}، ${money(p!.price * l.qty, lang)}`), `${t.total}: ${money(total, lang)}`].join('\n')
    try { await navigator.clipboard.writeText(text); say(t.ordered) } catch { say(t.copyFail) }
  }
  return (
    <Drawer title={t.bag}>
      {!lines.length ? <p className="blank">{t.emptyBag}</p> : (
        <div className="stack">
          <ul className="lines">
            {lines.map(({ l, i, p }) => (
              <li key={`${l.id}-${l.colour}-${l.size}`}>
                <img src={src(p!.colours[l.colour] ?? p!.colours[0], 's')} alt="" />
                <div>
                  <h3>{p!.name[lang]}</h3><p>{TONE[(p!.colours[l.colour] ?? p!.colours[0]).id][lang]}</p>
                  <div className="lines__set">
                    {p!.sizes.length > 1 && <select aria-label={t.size} value={l.size} onChange={(e) => {
                      const size = e.target.value, twin = bag.findIndex((b, k) => k !== i && b.id === l.id && b.colour === l.colour && b.size === size)
                      if (twin >= 0) { setLine(twin, { qty: bag[twin].qty + l.qty }); removeLine(i) } else setLine(i, { size })
                    }}>{p!.sizes.map((s) => <option key={s}>{s}</option>)}</select>}
                    <span className="qty" role="group" aria-label={t.qty}>
                      <button aria-label={`${t.qty} -1`} disabled={l.qty < 2} onClick={() => setLine(i, { qty: l.qty - 1 })}>−</button><output>{l.qty}</output><button aria-label={`${t.qty} +1`} onClick={() => setLine(i, { qty: l.qty + 1 })}>+</button>
                    </span>
                    <button className="link" onClick={() => removeLine(i)}>{t.remove}</button>
                  </div>
                </div>
                <b>{money(p!.price * l.qty, lang)}</b>
              </li>
            ))}
          </ul>
          <p className="total"><span>{t.total}</span><b>{money(total, lang)}</b></p>
          <button className="btn btn--big" onClick={copy}>{t.order}</button>
          <p className="small">{t.orderNote}</p>
        </div>
      )}
    </Drawer>
  )
}

function FavPanel() {
  const { lang, favs, uploads, colours, toggleFav, set, webgl } = useShop()
  const t = T[lang], items = favs.map((f) => findProduct(f, uploads)).filter((p) => !!p)
  return (
    <Drawer title={t.favourites}>
      {!items.length ? <p className="blank">{t.noFavs}</p> : (
        <ul className="lines">
          {items.map((p) => (
            <li key={p.id}>
              <img src={src(p.colours[colours[p.id] ?? 0] ?? p.colours[0], 's')} alt="" />
              <div><h3>{p.name[lang]}</h3><p>{money(p.price, lang)}</p>
                <div className="lines__set">
                  <button className="link" onClick={() => openPiece(p.id, webgl, set)}>{t.view}</button>
                  <button className="link" onClick={() => toggleFav(p.id)}>{t.remove}</button>
                </div></div>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  )
}

/** Jumps to a piece in the wardrobe from anywhere, clearing filters that would hide it. */
export function openPiece(id: string, webgl: boolean, set: (p: object) => void) {
  const s = useShop.getState()
  if (!selectVisible(s).some((p) => p.id === id)) s.setFilters(NO_FILTERS)
  set(webgl ? { panel: null, view: 'rail', active: id, selected: id } : { panel: 'zoom', selected: id, active: id })
}

function UploadPanel() {
  const { lang, set, say, setFilters } = useShop()
  const t = T[lang]
  const [img, setImg] = useState<Prepared | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const url = useMemo(() => (img ? URL.createObjectURL(img.blob) : ''), [img])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  const take = async (f?: File) => {
    if (!f) return
    setErr(null); setBusy(true)
    try { setImg(await prepare(f)) } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!img) return
    const f = new FormData(e.currentTarget)
    const sizes = [...new Set(String(f.get('sizes')).split(/[,،]/).map((s) => s.trim()).filter(Boolean))]
    const draft: Draft = { id: `own-${Date.now()}`, name: String(f.get('name')).trim(), price: Number(f.get('price')), category: f.get('type') as Category, sizes: sizes.length ? sizes : ['OS'], ...img }
    let kept = true
    try { await savePiece(draft) } catch { kept = false }
    const p = toProduct(draft)
    useShop.setState((s) => ({ uploads: [p, ...s.uploads] }))
    setFilters(NO_FILTERS)
    set({ panel: null, view: useShop.getState().webgl ? 'rail' : 'grid', active: p.id })
    say(kept ? t.upDone : t.errSave)
  }
  return (
    <Drawer title={t.upTitle}>
      <form className="stack" onSubmit={submit}>
        <label className="drop" data-over={over || undefined} data-has={img ? '' : undefined} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]) }}>
          <input type="file" accept="image/png,image/webp" className="sr" onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} />
          {img ? <><img src={url} alt="" /><span>{t.upReplace}</span></> : <><Icon name="hanger" /><b>{busy ? t.loading : t.upDrop}</b><span>{t.upSpec}</span></>}
        </label>
        {err && <p className="err" role="alert">{T[lang][err as 'errRead'] ?? t.errRead}</p>}
        <label className="field"><span>{t.upName}</span><input name="name" required maxLength={60} /></label>
        <div className="two">
          <label className="field"><span>{t.upPrice}</span><input name="price" type="number" inputMode="numeric" min={1} max={999999} required /></label>
          <label className="field"><span>{t.upType}</span><select name="type">{(Object.keys(CATEGORY) as Category[]).map((c) => <option key={c} value={c}>{CATEGORY[c][lang]}</option>)}</select></label>
        </div>
        <label className="field"><span>{t.upSizes}</span><input name="sizes" defaultValue="S, M, L" dir="ltr" /></label>
        <button className="btn btn--big" disabled={!img || busy}>{t.upHang}</button>
        <p className="small">{t.upLocal}</p>
      </form>
    </Drawer>
  )
}

function ZoomPanel() {
  const { lang, selected, uploads, colours, set, view } = useShop()
  const p = selected ? findProduct(selected, uploads) : null, t = T[lang]
  const pane = useRef<HTMLDivElement>(null), img = useRef<HTMLImageElement>(null)
  const [scale, setScale] = useState(2.6)
  const pos = useRef({ x: 0.5, y: 0.32 })
  const put = () => { if (img.current) { img.current.style.transformOrigin = `${pos.current.x * 100}% ${pos.current.y * 100}%`; img.current.style.transform = `scale(${scale})` } }
  useEffect(put)
  useEffect(() => { const c = pane.current; const f = (e: WheelEvent) => { e.preventDefault(); setScale((s) => Math.max(1, Math.min(5, s - e.deltaY * 0.004))) }; c?.addEventListener('wheel', f, { passive: false }); return () => c?.removeEventListener('wheel', f) }, [])
  useEffect(() => () => { if (view === 'grid') set({ selected: null }) }, [view, set])
  if (!p) return null
  return (
    <Drawer title={p.name[lang]} className="drawer--zoom">
      <div ref={pane} className="lens" onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        // A finger drags the cloth, a mouse looks around it.
        if (e.pointerType === 'mouse') pos.current = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
        else { const k = 1 / Math.max(0.4, scale - 1); pos.current = { x: Math.max(0, Math.min(1, pos.current.x - (e.movementX / r.width) * k)), y: Math.max(0, Math.min(1, pos.current.y - (e.movementY / r.height) * k)) } }
        put()
      }}>
        <img ref={img} src={src(p.colours[colours[p.id] ?? 0] ?? p.colours[0], 'l')} alt={p.name[lang]} draggable={false} />
      </div>
      <label className="lens__r"><span>{t.zoomHint}</span><input type="range" min={1} max={5} step={0.1} value={scale} aria-label={t.zoom} onChange={(e) => setScale(+e.target.value)} /></label>
    </Drawer>
  )
}

export function Toast() {
  const toast = useShop((s) => s.toast)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!toast) return
    // Re-showing the popover lifts it above any dialog opened since.
    const el = ref.current
    try { el?.hidePopover(); el?.showPopover() } catch {}
    const id = setTimeout(() => useShop.setState({ toast: null }), 3400)
    return () => clearTimeout(id)
  }, [toast])
  return (
    <div ref={ref} popover="manual" className="toast" role="status">
      <AnimatePresence>{toast && <motion.p key={toast.key} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>{toast.text}</motion.p>}</AnimatePresence>
    </div>
  )
}
