const P = {
  filter: 'M4 7h10m4 0h2M4 17h2m4 0h10M14 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  grid: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z',
  hanger: 'M9.5 6.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.8-1.1 1.6v.7l8.2 5.2c1.2.8.7 2.8-.8 2.8H4.600c-1.500 0-2-2-.8-2.800L12 11',
  heart: 'M12 20S4 15 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15 12 20 12 20z',
  bag: 'M5 8h14l1 12H4zM8.500 10V7a3.500 3.500 0 0 1 7 0v3',
  outfit: 'M9 4 4 6.500 6 11l2-.8V20h8v-9.800l2 .8 2-4.500L15 4c-.5 1.600-1.600 2.400-3 2.400S9.500 5.600 9 4z',
  plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6 6 18', next: 'M9 5l7 7-7 7', prev: 'M15 5l-7 7 7 7',
  zoom: 'M4.500 10.500a6 6 0 1 0 12 0 6 6 0 1 0-12 0M15 15l5 5M10.500 8v5M8 10.500h5', search: 'M4.500 10.500a6 6 0 1 0 12 0 6 6 0 1 0-12 0M15 15l5 5',
  shuffle: 'M4 7h3c5 0 5 10 10 10h3m0 0-3-3m3 3-3 3M4 17h3c1.700 0 2.800-1.100 3.700-2.600M13.300 9.600C14.200 8.100 15.300 7 17 7h3m0 0-3-3m3 3-3 3',
  trash: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13',
}
export type IconName = keyof typeof P
export const Icon = ({ name, fill }: { name: IconName; fill?: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={P[name]} /></svg>
)
