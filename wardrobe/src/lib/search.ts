import type { Category, Lang, Product, Tone } from './types'

export interface Filters {
  text: string
  categories: Category[]
  tones: Tone[]
  maxPrice: number | null
  favourites: boolean
}
export const NO_FILTERS: Filters = { text: '', categories: [], tones: [], maxPrice: null, favourites: false }

/** Fold Arabic spelling variants and digits so "اسود" matches "أسود" and "٩٠٠" matches "900". */
export const fold = (s: string) =>
  s.toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .trim()

const CATEGORY_WORDS: Record<Category, string[]> = {
  coats: ['معطف', 'معاطف', 'كاب', 'روب', 'كوت', 'coat', 'coats', 'cape', 'robe', 'outerwear'],
  jackets: ['جاكيت', 'جاكيتات', 'جاكت', 'ستره', 'سترات', 'طقم', 'بدله', 'jacket', 'jackets', 'blazer', 'suit'],
  dresses: ['فستان', 'فساتين', 'dress', 'dresses', 'gown'],
  tops: ['توب', 'توبات', 'بلوزه', 'كورسيه', 'top', 'tops', 'corset', 'blouse'],
  bottoms: ['بنطال', 'بنطلون', 'بناطيل', 'جينز', 'تنوره', 'تنانير', 'trousers', 'pants', 'jeans', 'skirt'],
  shoes: ['حذاء', 'احذيه', 'كعب', 'صندل', 'جزمه', 'shoe', 'shoes', 'heels', 'sandal', 'pump'],
  accessories: ['حقيبه', 'شنطه', 'شال', 'وشاح', 'نظاره', 'اكسسوار', 'اكسسوارات', 'bag', 'scarf', 'sunglasses', 'accessory', 'accessories'],
}
const TONE_WORDS: Record<Tone, string[]> = {
  lime: ['اصفر', 'صفراء', 'ليموني', 'ليمي', 'lime', 'yellow'],
  aubergine: ['بنفسجي', 'باذنجاني', 'موف', 'purple', 'aubergine', 'violet'],
  coral: ['احمر', 'حمراء', 'مرجاني', 'وردي', 'red', 'coral', 'pink'],
  chrome: ['فضي', 'فضيه', 'رمادي', 'كروم', 'silver', 'grey', 'gray', 'chrome'],
  ivory: ['ابيض', 'بيضاء', 'عاجي', 'بيج', 'white', 'ivory', 'cream', 'beige'],
  black: ['اسود', 'سوداء', 'black'],
  blue: ['ازرق', 'زرقاء', 'كحلي', 'blue', 'navy'],
  green: ['اخضر', 'خضراء', 'green'],
  brown: ['بني', 'بنيه', 'برتقالي', 'جملي', 'brown', 'orange', 'camel'],
}
const lookup = <T extends string>(table: Record<T, string[]>, word: string): T | null => {
  const bare = word.replace(/^(وال|بال|ال)/, '')
  for (const key in table) if (table[key].includes(word) || table[key].includes(bare)) return key
  return null
}
const MAX_WORDS = ['تحت', 'اقل', 'حتي', 'بحدود', 'under', 'below', 'max', '<']
const NOISE = new Set(['من', 'ريال', 'ر.س', 'sar', 'لون', 'than', 'less', 'a', 'the', 'في', 'or', 'او'])

/** Turns "معطف أسود تحت 2500" or "black coat under 2500" into real filters; leftovers stay as text. */
export function parseQuery(q: string): Pick<Filters, 'text' | 'categories' | 'tones' | 'maxPrice'> {
  const out = { text: '', categories: [] as Category[], tones: [] as Tone[], maxPrice: null as number | null }
  const rest: string[] = []
  let wantsMax = false
  for (const w of fold(q).split(/\s+/).filter(Boolean)) {
    if (MAX_WORDS.includes(w)) { wantsMax = true; continue }
    const n = Number(w.replace(/[^\d]/g, ''))
    if (/^\d[\d,]*$/.test(w) && (wantsMax || n >= 100)) { out.maxPrice = n; wantsMax = false; continue }
    if (NOISE.has(w)) continue
    const cat = lookup(CATEGORY_WORDS, w)
    if (cat) { if (!out.categories.includes(cat)) out.categories.push(cat); continue }
    const tone = lookup(TONE_WORDS, w)
    if (tone) { if (!out.tones.includes(tone)) out.tones.push(tone); continue }
    rest.push(w)
  }
  out.text = rest.join(' ')
  return out
}

export function applyFilters(all: Product[], f: Filters, favs: string[]): Product[] {
  const words = fold(f.text).split(/\s+/).filter(Boolean)
  return all.filter((p) => {
    if (f.categories.length && !f.categories.includes(p.category)) return false
    if (f.tones.length && !p.colours.some((c) => f.tones.includes(c.id))) return false
    if (f.maxPrice != null && p.price > f.maxPrice) return false
    if (f.favourites && !favs.includes(p.id)) return false
    if (!words.length) return true
    const hay = fold([p.name.ar, p.name.en, p.word.ar, p.word.en, p.fabric.ar, p.fabric.en, p.note.ar, p.note.en].join(' '))
    return words.every((w) => hay.includes(w))
  })
}
/** Best colourway to show for the active colour filter. */
export const matchColour = (p: Product, tones: Tone[]) => {
  const i = p.colours.findIndex((c) => tones.includes(c.id))
  return i < 0 ? 0 : i
}
export const money = (n: number, lang: Lang) => {
  const v = new Intl.NumberFormat('en-US').format(n)
  return lang === 'ar' ? `${v} ر.س` : `SAR ${v}`
}
