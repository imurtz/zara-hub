import { Experience } from '@/ui/Experience'
import { PRODUCTS } from '@/lib/products'
import { money } from '@/lib/search'

export default function Page() {
  return (
    <>
      <Experience />
      <noscript>
        <h1>دولاب</h1>
        <p>فعّل JavaScript لتفتح الدولاب.</p>
        <ul>{PRODUCTS.map((p) => <li key={p.id}>{p.name.ar}، {money(p.price, 'ar')}</li>)}</ul>
      </noscript>
    </>
  )
}
