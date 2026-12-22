// Captures the Dawra demo frame by frame with the page clock stopped between frames. node film.mjs [maxSeconds]
import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync, rmSync } from 'node:fs'
const { chromium } = createRequire('C:/Users/rayen/web3d-studio/package.json')('playwright-core')
const DIR = 'C:/Users/rayen/AppData/Local/Temp/claude/s/958102576246/scratchpad/film/raw'
rmSync(DIR, { recursive: true, force: true }); mkdirSync(DIR, { recursive: true })
const LIMIT = +(process.argv[2] ?? 999) * 30
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.3, hasTouch: true, isMobile: true })
const p = await c.newPage()
p.on('pageerror', (e) => console.log('error', e.message))
await p.clock.install({ time: new Date('2026-12-20T12:20:00') })
await p.goto('http://localhost:5181/?probe')
const cdp = await c.newCDPSession(p)
// Loading: let time run until the opening has arrived.
// The film starts with the line-up of the four mlewis, so stop right when it begins.
for (let i = 0; i < 1500; i++) {
  await p.clock.runFor(33); await p.waitForTimeout(15)
  if (await p.evaluate(() => window.__tour?.intro === 1 && !!window.__stage).catch(() => false)) break
}
// From here time only moves when a frame is taken.
await p.clock.pauseAt(await p.evaluate(() => Date.now() + 50))
let f = 0, cap = '', dot = null, t0 = 0
const log = []
class Stop extends Error {}
async function frame(n = 1) {
  for (let i = 0; i < n; i++) {
    if (f >= LIMIT) throw new Stop()
    if (f === 0) t0 = await p.evaluate(() => performance.now())
    await p.clock.runFor(1000 / 30)
    await p.screenshot({ path: `${DIR}/f${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 })
    log.push({ f, cap, dot: dot && { ...dot } })
    f++
  }
}
const hold = (s) => frame(Math.round(s * 30))
/** Takes frames until something is true in the page. */
async function until(fn, max = 15) {
  for (let i = 0; i < max * 30 && !(await p.evaluate(fn)); i++) await frame()
}
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
async function tap(x, y, after = 0.5) {
  dot = { x, y, down: true }
  await touch('touchStart', x, y); await frame(3)
  await touch('touchEnd'); dot = { x, y, down: false, up: f }
  await hold(after)
}
async function drag(x0, y0, x1, y1, s, after = 0.4) {
  const n = Math.round(s * 30)
  dot = { x: x0, y: y0, down: true }
  await touch('touchStart', x0, y0); await frame(2)
  for (let i = 1; i <= n; i++) {
    const t = i / n, e = t * t * (3 - 2 * t)
    const x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e
    dot = { x, y, down: true }
    await touch('touchMove', x, y); await frame()
  }
  await touch('touchEnd'); dot = { x: x1, y: y1, down: false, up: f }
  await hold(after)
}
const box = async (loc) => { const r = await loc.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2] }
const tapOn = async (loc, after) => tap(...(await box(loc)), after)
const btn = (name) => p.getByRole('button', { name, exact: typeof name === 'string' })
const where = async (n) => { const a = await p.evaluate((n) => window.__stage.where(n), n); return [a.x, a.y] }
async function scrollTo(goal, s) {
  const [y0, y1] = await p.evaluate((g) => { const t = document.querySelector('.track'); const r = t.offsetHeight - t.firstElementChild.offsetHeight; return [scrollY, t.offsetTop + g * r] }, goal)
  const n = Math.round(s * 30)
  for (let i = 1; i <= n; i++) {
    const t = i / n, e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
    await p.evaluate((y) => scrollTo(0, y), y0 + (y1 - y0) * e); await frame()
  }
}
try {
  cap = 'A mlewi shop, built in 3D'
  await until(() => window.__tour.intro === 0)
  await hold(1.1)
  cap = 'Swipe through the house mlewis'
  await drag(320, 470, 90, 470, 0.35, 1.3)
  await drag(320, 470, 90, 470, 0.35, 1.3)
  await drag(90, 470, 320, 470, 0.35, 1.2)
  await drag(90, 470, 320, 470, 0.35, 1.0)
  cap = 'Scroll, and it opens up'
  dot = null
  // Past the open bread the site lets go of the scroll and plays on to the table by itself.
  await scrollTo(0.505, 4.2)
  await until(() => window.__tour.p === 1 && !window.__tour.auto)
  await hold(0.9)
  cap = 'Or make your own'
  await tapOn(btn('Roule le tien'), 0.3)
  await until(() => window.__build.getState().mode === 'build')
  await hold(1.2)
  cap = 'Order several at once'
  await tapOn(p.getByRole('button', { name: 'Un de plus' }), 1.5)
  cap = 'Tap to fill it'
  // The bottle needs its time: it lifts, tips over and squeezes its line.
  for (const [id, s] of [['harissa', 0.8], ['mayo', 2.0], ['chawarma', 0.8], ['fromage', 0.7], ['oignons', 0.7]]) await tap(...(await where('item-' + id)), s)
  await hold(0.6)
  cap = 'Roll it with your finger'
  await drag(195, 330, 195, 40, 0.8, 0.3)
  await until(() => { const s = window.__build.getState(); return s.at === 1 && s.phase === 'fill' && window.__rig.send === 0 })
  await hold(0.5)
  await tapOn(btn('Le même'), 1.6)
  await tapOn(btn('Rouler'), 0.3)
  cap = 'Cooked, flipped, cut'
  await until(() => window.__rig.stand > 0.02)
  cap = ''
  await hold(2.6)
  cap = 'Straight to the kitchen'
  await tapOn(btn(/^Ajouter les/), 1.4)
  await tapOn(btn(/^Panier/), 0.9)
  await tapOn(btn('Commander'), 0.6)
  await tapOn(p.getByLabel('Ton prénom'), 0.2)
  for (const ch of 'Sarra') { await p.keyboard.type(ch); await frame(4) }
  await hold(0.4)
  await tapOn(btn('Envoyer en cuisine'), 3.4)
} catch (e) { if (!(e instanceof Stop)) { console.log('stopped at frame', f, e.message.slice(0, 300)); await p.screenshot({ path: DIR + '/../broke.png' }) } }
const sounds = await p.evaluate(() => window.__sounds ?? [])
writeFileSync(DIR + '/../log.json', JSON.stringify({ scale: 1.3, t0, frames: log, sounds }))
console.log('sounds', sounds.length)
console.log('frames', f, 'seconds', (f / 30).toFixed(1))
await b.close()
