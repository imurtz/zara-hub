export type Lang = 'ar' | 'en'
export type Bi = Record<Lang, string>
export type Category = 'coats' | 'jackets' | 'dresses' | 'tops' | 'bottoms' | 'shoes' | 'accessories'
/** How a piece is held on the rail. */
export type Hang = 'shoulder' | 'clip' | 'hook' | 'tray'
export type Tone = 'lime' | 'aubergine' | 'coral' | 'chrome' | 'ivory' | 'black' | 'blue' | 'green' | 'brown'
export type Slot = 'outer' | 'dress' | 'top' | 'bottom' | 'shoes' | 'extra'

export interface Colour {
  id: Tone
  /** File stem under /pieces, or a blob: URL for uploaded pieces. */
  file: string
  hex: string
}

export interface Product {
  id: string
  name: Bi
  /** One word, set huge on the back wall. */
  word: Bi
  note: Bi
  fabric: Bi
  category: Category
  slot: Slot
  hang: Hang
  price: number
  sizes: string[]
  colours: Colour[]
  /** Pixel size of the cut-out, for aspect ratio. */
  px: [number, number]
  /** Height in the 3D scene, metres. */
  height: number
  /** Colour the wardrobe turns when this piece is in front. */
  stage: Stage
  uploaded?: boolean
}
export type Stage = 'lime' | 'aubergine' | 'coral' | 'chrome' | 'ivory'

export const STAGES: Record<Stage, { wall: string; ink: string }> = {
  lime: { wall: '#D5FF3F', ink: '#291638' },
  aubergine: { wall: '#291638', ink: '#F5F2E9' },
  coral: { wall: '#FF594D', ink: '#291638' },
  chrome: { wall: '#BCC4CC', ink: '#291638' },
  ivory: { wall: '#F5F2E9', ink: '#291638' },
}
export const TONE_HEX: Record<Tone, string> = {
  lime: '#C9EE3A', aubergine: '#4A2A63', coral: '#F2594C', chrome: '#BCC4CC', ivory: '#EDE6D6',
  black: '#1E1C1F', blue: '#2C3F94', green: '#2E6B55', brown: '#9A5426',
}
