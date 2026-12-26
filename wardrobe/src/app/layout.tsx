import type { Metadata, Viewport } from 'next'
import { Alexandria } from 'next/font/google'
import './globals.css'

const font = Alexandria({ subsets: ['arabic', 'latin'], variable: '--font', display: 'swap' })

export const metadata: Metadata = {
  title: 'دولاب | Dolab',
  description: 'متجر أزياء داخل دولاب ثلاثي الأبعاد: قلّب القطع بيدك، أخرجها، ونسّق إطلالتك.',
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#291638' }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ar" dir="rtl" className={font.variable}><body>{children}</body></html>
}
