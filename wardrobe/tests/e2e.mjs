// Drives the built site (npm run build first) in real Chromium: node tests/e2e.mjs
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { deflateSync, crc32 } from 'node:zlib'
import { serve } from './serve.mjs'
const { chromium, devices } = createRequire(process.env.PLAYWRIGHT_FROM || '/opt/node22/lib/')('playwright')

/** Minimal PNG: a coral block, optionally surrounded by transparency. */
function png(transparent) {
  const w = 240, h = 320, raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const inside = x > 50 && x < 190 && y > 30 && y < 290
    raw.set(inside ? [255, 89, 77, 255] : [255, 255, 255, transparent ? 0 : 255], y * (w * 4 + 1) + 1 + x * 4)
  }
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + d.length)) >>> 0, 8 + d.length); return b }
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
const PORT = 4555 + (Number.parseInt(process.argv[2]) || 0), // Half-resolution rendering keeps software WebGL usable on machines without a GPU.
  desk = { viewport: { width: 1100, height: 700 }, deviceScaleFactor: 0.5 }, phone = { ...devices['iPhone 13'], deviceScaleFactor: 0.5 }
const server = await serve(PORT)
const launch = (args) => chromium.launch({ args })
const gpu = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
const browser = await launch(gpu)
const name = (p) => p.locator('.hud__name h2').last().innerText()
const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 15000 })

async function open(opts, b = browser) {
  const ctx = await b.newContext(opts), page = await ctx.newPage()
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()) })
  await page.goto(`http://localhost:${PORT}/`)
  return page
}
const inside = async (opts) => { const p = await open(opts); await p.locator('.opening .btn').click(); await p.waitForSelector('.hud'); return p }

const tests = {
  'doors open by themselves': async () => {
    const p = await open(desk)
    await p.waitForSelector('.hud', { timeout: 25000 }); return p
  },
  'mouse drag flicks through and does not select': async () => {
    const p = await inside(desk), before = await name(p)
    await p.mouse.move(400, 350); await p.mouse.down(); await p.mouse.move(520, 352, { steps: 4 }); await p.mouse.move(760, 355, { steps: 6 }); await p.mouse.up()
    await until(p, (b) => ![...document.querySelectorAll('.hud__name h2')].some((e) => e.innerText === b), before)
    assert.equal(await p.locator('.detail').count(), 0); return p
  },
  'touch swipe works on a phone': async () => {
    const p = await inside(phone), before = await name(p), cdp = await p.context().newCDPSession(p)
    const t = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 300 }] })
    await t('touchStart', 90); for (const x of [120, 160, 210, 270, 330]) await t('touchMove', x); await t('touchEnd')
    await until(p, (b) => ![...document.querySelectorAll('.hud__name h2')].some((e) => e.innerText === b), before)
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways overflow'); return p
  },
  'tapping the garment takes it out; Escape hangs it back': async () => {
    const p = await inside(desk); await p.waitForTimeout(3500)
    await p.mouse.click(550, 330); await p.waitForSelector('.detail')
    await p.keyboard.press('Escape'); await p.waitForSelector('.detail', { state: 'detached' }); return p
  },
  'size is required, then bag keeps colour, quantity and total after reload': async () => {
    const p = await inside(desk)
    await p.locator('.hud__take').click()
    await p.locator('.detail .btn--big').click()
    assert.match(await p.locator('.detail__l').last().innerText(), /اختر المقاس/)
    await p.locator('.swatches button').nth(1).click(); await p.locator('.sizes button', { hasText: 'M' }).click()
    await p.locator('.detail .btn--big').click(); await p.locator('.detail .round--big').click()
    await p.reload(); await p.locator('.opening .btn').click()
    await p.locator('.tools .tool').nth(4).click()
    assert.match(await p.locator('.lines').innerText(), /باذنجاني/)
    await p.locator('.qty button').last().click()
    assert.match(await p.locator('.drawer .total').innerText(), /3,780/)
    await p.keyboard.press('Escape'); await p.locator('.tools .tool').nth(3).click()
    assert.equal(await p.locator('.lines li').count(), 1); return p
  },
  'plain-language search filters the rail, and an empty result recovers': async () => {
    const p = await inside(desk); await p.locator('.tools .tool').first().click()
    const box = p.locator('.search input')
    await box.fill('معطف أسود تحت ٢٥٠٠'); assert.match(await p.locator('.drawer .btn--big').innerText(), /\(2\)/)
    await box.fill('green dress'); assert.match(await p.locator('.drawer .btn--big').innerText(), /\(1\)/)
    await p.locator('.drawer .btn--big').click(); await p.waitForFunction(() => document.querySelectorAll('.ticks i').length === 1)
    await p.locator('.tools .tool').first().click(); await box.fill('zzzz'); await p.locator('.drawer header .round').click()
    await p.locator('.nothing .btn').click(); await p.waitForFunction(() => document.querySelectorAll('.ticks i').length > 25); return p
  },
  'grid opens a piece in the wardrobe': async () => {
    const p = await inside(desk); await p.locator('.tools .tool').nth(1).click(); await p.waitForSelector('.cell')
    assert.ok((await p.locator('.cell').count()) > 25)
    const want = await p.locator('.cell h3').nth(2).innerText()
    await p.locator('.cell__b').nth(2).click(); await p.waitForSelector('.detail')
    assert.equal((await p.locator('.detail h2').innerText()).replace(/\s+/g, ' '), want); return p
  },
  'fabric zoom scales the full-size photo': async () => {
    const p = await inside(desk); await p.locator('.hud__take').click(); await p.locator('.detail__more button').first().click()
    await p.locator('.lens').hover(); await p.waitForFunction(() => document.querySelector('.lens img').naturalWidth > 1000)
    await p.locator('.lens__r input').fill('4'); assert.match(await p.locator('.lens img').getAttribute('style'), /scale\(4\)/); return p
  },
  'outfit: dress replaces top and bottom, look goes to the bag and can be saved': async () => {
    const p = await inside(desk); await p.locator('.tools .tool').nth(2).click(); await p.waitForTimeout(1200)
    const row = (i) => p.locator('.fit__side li').nth(i)
    await row(2).locator('button').last().click(); await row(1).locator('button').last().click()
    if (/بدون/.test(await row(1).innerText())) await row(1).locator('button').last().click()
    assert.match(await row(2).innerText(), /بدون/); assert.match(await row(3).innerText(), /بدون/)
    await p.locator('.fit .row button').nth(2).click(); assert.equal(await p.locator('.saved > span').count(), 1)
    await p.locator('.fit .btn--big').click(); await p.locator('.tools .tool').nth(4).click()
    assert.ok((await p.locator('.lines li').count()) >= 3); return p
  },
  'upload: opaque photo is refused, transparent one hangs, survives reload, deletes': async () => {
    const p = await inside(desk); await p.locator('.side .tool').click()
    const file = p.locator('.drop input')
    await file.setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png(false) }); assert.match(await p.locator('.err').innerText(), /ليست شفافة/)
    await file.setInputFiles({ name: 'b.png', mimeType: 'image/png', buffer: png(true) }); await p.waitForSelector('.drop img')
    await p.locator('[name=name]').fill('قميص تجريبي'); await p.locator('[name=price]').fill('350'); await p.locator('.drawer .btn--big').click()
    await until(p, () => [...document.querySelectorAll('.hud__name h2')].some((e) => e.innerText === 'قميص تجريبي'))
    await p.reload(); await p.locator('.opening .btn').click(); await p.locator('.ticks input').fill('0')
    await p.locator('.tools .tool').nth(1).click(); await p.locator('.cell__b').first().click(); await p.waitForSelector('.detail')
    assert.match(await p.locator('.detail h2').innerText(), /قميص تجريبي/)
    await p.locator('.detail__more button').last().click(); await p.waitForSelector('.detail', { state: 'detached' })
    await p.reload(); await p.locator('.opening .btn').click(); await p.locator('.tools .tool').nth(1).click(); await p.waitForSelector('.cell')
    assert.equal(await p.getByText('قميص تجريبي').count(), 0); return p
  },
  'English flips direction and keyboard order': async () => {
    const p = await inside(desk); await p.locator('.lang').click()
    assert.equal(await p.evaluate(() => document.documentElement.dir), 'ltr'); assert.match(await name(p), /Crimson/)
    await p.keyboard.press('ArrowRight'); await until(p, () => [...document.querySelectorAll('.hud__name h2')].some((e) => /Sawtooth/.test(e.innerText))); return p
  },
  'reduced motion skips the opening': async () => {
    const p = await open({ ...desk, reducedMotion: 'reduce' }); await p.waitForSelector('.hud', { timeout: 20000 }); return p
  },
  'without WebGL the shop falls back to the grid': async () => {
    const b = await launch(['--disable-gpu', '--disable-3d-apis', '--disable-software-rasterizer']), p = await open(desk, b)
    await p.waitForSelector('.cell'); await p.locator('.cell__b').first().click(); await p.waitForSelector('.lens'); p.browserToClose = b; return p
  },
}
let failed = 0
// Optional shard: node tests/e2e.mjs 1/2
const [k, of] = (process.argv[2] || '1/1').split('/').map(Number)
const queue = Object.entries(tests).filter((_, i) => i % of === k - 1)
await Promise.all([0, 1].map(async () => {
  for (let next; (next = queue.shift());) {
    const [n, run] = next
    try {
      const p = await run(); assert.deepEqual(p.errors, [], 'console errors'); console.log('ok   ', n)
      await p.context().close(); await p.browserToClose?.close()
    } catch (e) { failed++; console.log('FAIL ', n, '\n      ', String(e.message).split('\n').slice(0, 6).join('\n       ')) }
  }
}))
await browser.close(); server.close()
process.exit(failed ? 1 : 0)
