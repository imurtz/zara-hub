import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { PRODUCTS } from './products'
import { NO_FILTERS, applyFilters, matchColour, type Filters } from './search'
import type { Lang, Product, Slot } from './types'

export interface Line { id: string; colour: number; size: string; qty: number }
export interface Pick { id: string; colour: number }
export type Look = Partial<Record<Slot, Pick>>
export type Panel = null | 'filter' | 'bag' | 'favourites' | 'upload' | 'zoom' | 'credits'
export type View = 'rail' | 'grid' | 'outfit'

interface State {
  lang: Lang
  bag: Line[]
  favs: string[]
  look: Look
  looks: Look[]
  // session only
  uploads: Product[]
  filters: Filters
  opened: boolean
  active: string
  selected: string | null
  colours: Record<string, number>
  view: View
  panel: Panel
  toast: { text: string; key: number } | null
  webgl: boolean
  set: (p: Partial<State>) => void
  say: (text: string) => void
  toggleFav: (id: string) => void
  addLine: (id: string, colour: number, size: string) => void
  setLine: (i: number, p: Partial<Line>) => void
  removeLine: (i: number) => void
  wear: (p: Product, colour: number) => void
  setColour: (id: string, i: number) => void
  setFilters: (p: Partial<Filters>) => void
}

export const useShop = create<State>()(
  persist(
    (set, get) => ({
      lang: 'ar', bag: [], favs: [], look: {}, looks: [],
      uploads: [], filters: NO_FILTERS, opened: false, active: PRODUCTS[0].id, selected: null, colours: {},
      view: 'rail', panel: null, toast: null, webgl: true,
      set: (p) => set(p),
      say: (text) => set({ toast: { text, key: Date.now() } }),
      toggleFav: (id) => set((s) => ({ favs: s.favs.includes(id) ? s.favs.filter((f) => f !== id) : [...s.favs, id] })),
      addLine: (id, colour, size) => set((s) => {
        const i = s.bag.findIndex((l) => l.id === id && l.colour === colour && l.size === size)
        return { bag: i < 0 ? [...s.bag, { id, colour, size, qty: 1 }] : s.bag.map((l, k) => (k === i ? { ...l, qty: l.qty + 1 } : l)) }
      }),
      setLine: (i, p) => set((s) => ({ bag: s.bag.map((l, k) => (k === i ? { ...l, ...p } : l)) })),
      removeLine: (i) => set((s) => ({ bag: s.bag.filter((_, k) => k !== i) })),
      wear: (p, colour) => set((s) => {
        const look: Look = { ...s.look, [p.slot]: { id: p.id, colour } }
        // A dress or suit replaces a separate top and bottom, and the other way round.
        if (p.slot === 'dress') { delete look.top; delete look.bottom }
        if (p.slot === 'top' || p.slot === 'bottom') delete look.dress
        return { look }
      }),
      setColour: (id, i) => set((s) => ({ colours: { ...s.colours, [id]: i } })),
      setFilters: (p) => set((s) => {
        const filters = { ...s.filters, ...p }
        const list = applyFilters([...s.uploads, ...PRODUCTS], filters, s.favs)
        const colours = { ...s.colours }
        if (filters.tones.length) for (const x of list) if (!filters.tones.includes(x.colours[colours[x.id] ?? 0].id)) colours[x.id] = matchColour(x, filters.tones)
        return { filters, colours, selected: null, active: list.some((x) => x.id === s.active) ? s.active : (list[0]?.id ?? s.active) }
      }),
    }),
    {
      name: 'dolab', version: 1,
      partialize: ({ lang, bag, favs, look, looks }) => ({ lang, bag, favs, look, looks }),
    },
  ),
)

let memo: { u: Product[]; f: Filters; v: string[]; out: Product[] } | null = null
/** Pieces on the rail after filtering; memoised so the reference is stable between renders. */
export const selectVisible = (s: State) => {
  if (!memo || memo.u !== s.uploads || memo.f !== s.filters || (s.filters.favourites && memo.v !== s.favs))
    memo = { u: s.uploads, f: s.filters, v: s.favs, out: applyFilters([...s.uploads, ...PRODUCTS], s.filters, s.favs) }
  return memo.out
}
export const findProduct = (id: string, uploads: Product[]) => uploads.find((p) => p.id === id) ?? PRODUCTS.find((p) => p.id === id)
export const filterCount = (f: Filters) => f.categories.length + f.tones.length + (f.maxPrice != null ? 1 : 0) + (f.text ? 1 : 0) + (f.favourites ? 1 : 0)
