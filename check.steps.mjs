/** What the checker does on this site: the approved storyboard, moment by moment. */
export const limits = {
  phone: { kb: 1500, triangles: 100_000, calls: 80, fps: 50 },
  desktop: { kb: 4000, triangles: 500_000, calls: 200, fps: 55 },
}
const sum = (page) => page.locator('.sum').innerText()
const button = (page, name) => page.getByRole('button', { name, exact: true })

/** A real finger (or mouse) pulling the bread up. `part` is the share of the way, 1 is a full pull. */
async function swipe(page, view, part, release = true) {
  const a = await page.evaluate(() => window.__stage.where('bread'))
  const from = { x: a.x, y: a.y + 60 }
  const far = view.height * 0.42 * part
  if (view.touch) {
    const cdp = (page.__cdp ??= await page.context().newCDPSession(page))
    const send = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: from.x, y }] })
    await send('touchStart', from.y)
    for (let i = 1; i <= 14; i++) await send('touchMove', from.y - (far * i) / 14), await page.waitForTimeout(16)
    if (release) await send('touchEnd')
    return () => send('touchEnd')
  }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= 14; i++) await page.mouse.move(from.x, from.y - (far * i) / 14), await page.waitForTimeout(16)
  if (release) await page.mouse.up()
  return () => page.mouse.up()
}

const tour = (page) => page.evaluate(() => ({ ...window.__tour }))
const own = (page) => page.evaluate(() => ({ y: scrollY, locked: document.documentElement.classList.contains('locked') }))
/** A finger across the opening. */
async function sideways(page, view, dx, y = 0.5) {
  const x0 = view.width / 2 - dx / 2
  const yy = view.height * y
  if (view.touch) {
    const cdp = (page.__cdp ??= await page.context().newCDPSession(page))
    const send = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: yy }] })
    await send('touchStart', x0)
    for (let i = 1; i <= 10; i++) await send('touchMove', x0 + (dx * i) / 10), await page.waitForTimeout(14)
    return send('touchEnd')
  }
  await page.mouse.move(x0, yy)
  await page.mouse.down()
  for (let i = 1; i <= 10; i++) await page.mouse.move(x0 + (dx * i) / 10, yy), await page.waitForTimeout(14)
  await page.mouse.up()
}
/** A real scroll to a share of the way, with a finger or a wheel. Keeps the time between frames. */
async function scrollTo(page, view, p) {
  const far = await page.evaluate((v) => {
    const t = document.querySelector('.track')
    window.__t = []
    let last = performance.now()
    window.__on = true
    const tick = (n) => (window.__t.push(n - last), (last = n), window.__on && requestAnimationFrame(tick))
    requestAnimationFrame(tick)
    return v * (t.offsetHeight - t.firstElementChild.offsetHeight) - scrollY
  }, p)
  const cdp = (page.__cdp ??= await page.context().newCDPSession(page))
  if (Math.abs(far) > 1) await cdp.send('Input.synthesizeScrollGesture', { x: Math.round(view.width / 2), y: Math.round(view.height / 2), yDistance: -Math.round(far), speed: 1600, gestureSourceType: view.touch ? 'touch' : 'mouse', preventFling: true })
  // A finger gesture stops a few pixels short: finish the way.
  await page.evaluate((v) => { const t = document.querySelector('.track'); window.scrollTo(0, v * (t.offsetHeight - t.firstElementChild.offsetHeight)) }, p)
  // First the page must have noticed the scroll: on a slow phone that takes a few frames.
  await page.waitForFunction(() => { const t = document.querySelector('.track'); const at = Math.min(1, Math.max(0, (scrollY - t.offsetTop) / (t.offsetHeight - t.firstElementChild.offsetHeight))); return Math.abs(window.__tour.goal - at) < 0.002 }, null, { timeout: 12000 })
  await page.waitForFunction(() => Math.abs(window.__tour.p - window.__tour.goal) < 0.0005 || matchMedia('(prefers-reduced-motion: reduce)').matches, null, { timeout: 12000 })
  await page.waitForTimeout(250)
  const times = await page.evaluate(() => ((window.__on = false), window.__t.slice(3).sort((a, b) => a - b)))
  const mean = times.reduce((a, b) => a + b, 0) / times.length
  console.log(`  ${view.id}: scroll to ${p}: ${Math.round(1000 / mean)} fps, slowest 1 in 20 ${times[Math.floor(times.length * 0.95)].toFixed(0)} ms`)
}
const near = (a, b, d = 0.04) => Math.abs(a - b) < d

export const steps = [
  // The line-up of the four ends by itself after about 2.3 s; the photo is the belt at rest.
  ['1-opening', async ({ page }) => { await page.waitForFunction(() => !(window.__tour?.intro > 0), null, { timeout: 8000 }); await page.waitForTimeout(500) }],
  ['2-swipe', async ({ page, view, expect }) => {
    await sideways(page, view, -view.width * 0.4)
    await page.waitForTimeout(700)
    const t = await tour(page)
    expect(near(t.slide, 1), `a swipe to the left gave place ${t.slide}`)
    expect((await page.locator('.about p').innerText()).startsWith('Mechouia'), 'the text did not change with the mlewi')
    expect((await own(page)).y === 0, 'a sideways swipe moved the page')
  }],
  ['3-small-drag', async ({ page, view, expect }) => {
    await sideways(page, view, 24)
    await page.waitForTimeout(700)
    expect(near((await tour(page)).slide, 1), 'a tiny drag should come back')
  }],
  ['4-back-past-first', async ({ page, view, expect }) => {
    await sideways(page, view, view.width * 0.4)
    await page.waitForTimeout(600)
    await sideways(page, view, view.width * 0.4)
    await page.waitForTimeout(700)
    expect((await page.locator('.about h2').innerText()).toLowerCase().includes('double'), 'swiping back from the first should show the last')
    await page.locator('.dots button').first().click()
    await page.waitForTimeout(700)
    expect((await page.locator('.about h2').innerText()).toLowerCase().includes('classique'), 'the first dot should show the Classique')
  }],
  ['5-order-now', async ({ page, expect }) => {
    await page.locator('.dock[data-on=true]').getByRole('button', { name: /^Ajouter/ }).click()
    await page.waitForTimeout(250)
    expect((await page.locator('.basket').innerText()).includes('1'), 'Ajouter did not count at once')
    await page.waitForTimeout(1100)
  }],
  ['6-closing', async ({ page, view }) => scrollTo(page, view, 0.08)],
  ['7-whole', async ({ page, view }) => scrollTo(page, view, 0.17)],
  ['8-unrolling', async ({ page, view }) => scrollTo(page, view, 0.42)],
  ['9-open', async ({ page, view, expect }) => {
    await scrollTo(page, view, 0.505)
    expect((await page.evaluate(() => window.__rig.S)) < 0.05, 'the bread is not fully open in the middle of the scroll')
  }],
  ['10-apart', async ({ page, view }) => scrollTo(page, view, 0.78)],
  ['11-your-turn', async ({ page, view, expect }) => {
    await scrollTo(page, view, 1)
    expect(await button(page, 'Roule le tien').isVisible(), 'no button at the end of the scroll')
  }],
  ['12-back-up', async ({ page, view, expect }) => {
    await scrollTo(page, view, 0)
    await page.waitForTimeout(300)
    const t = await tour(page)
    expect(t.p === 0, `scrolling back up stopped at ${t.p}`)
  }],
  ['13-modifier', async ({ page, expect }) => {
    await button(page, 'Modifier').first().click()
    await page.waitForTimeout(2700)
    expect((await sum(page)).includes('5 sur 8'), `Modifier gave: ${await sum(page)}`)
    expect((await own(page)).locked, 'the page still scrolls while building')
  }],
  ['14-close', async ({ page, expect }) => {
    await button(page, 'Fermer').click()
    await page.waitForTimeout(900)
    expect(!(await own(page)).locked, 'the page stayed locked after closing')
    expect(await button(page, 'Continuer le tien').isVisible(), 'the unfinished mlewi was forgotten')
  }],
  ['15-continue-and-empty', async ({ page, expect }) => {
    await button(page, 'Continuer le tien').click()
    await page.waitForTimeout(500)
    for (let i = 0; i < 5; i++) await button(page, 'Annuler').click(), await page.waitForTimeout(80)
    await page.waitForTimeout(600)
    // Empty bread: the price gives way to "how many".
    const pick = await page.locator('.count-pick').innerText({ timeout: 3000 }).catch(() => 'missing')
    expect(pick.includes('mlewi'), `after five undos the count picker should show: ${pick}`)
  }],
  ['16-empty-roll', async ({ page, expect }) => {
    await button(page, 'Rouler').click()
    expect((await page.locator('.say').innerText()).includes('vide'), 'no answer when rolling an empty bread')
  }],
  ['17-first-tap', async ({ page, tap3d }) => {
    await tap3d('item-harissa')
    await page.waitForTimeout(620)
  }],
  ['18-filling', async ({ page, tap3d, view, expect }) => {
    for (const id of ['fromage', 'frites', 'thon', 'chawarma']) await tap3d(`item-${id}`), await page.waitForTimeout(90)
    if (!view.reduced) await page.waitForTimeout(160)
    expect((await sum(page)).includes('5 sur 8'), `5 taps gave: ${await sum(page)}`)
  }],
  ['19-undo', async ({ page, expect }) => {
    await page.waitForTimeout(700)
    await button(page, 'Annuler').click()
    await page.waitForTimeout(500)
    expect((await sum(page)).includes('4 sur 8'), `undo gave: ${await sum(page)}`)
  }],
  ['20-full', async ({ page, tap3d, expect }) => {
    for (const id of ['omelette', 'chawarma', 'salami', 'oignons', 'mechouia']) await tap3d(`item-${id}`), await page.waitForTimeout(60)
    await page.waitForTimeout(250)
    expect((await page.locator('.say').innerText()).includes('khouya'), 'no reason shown when the bread is full')
    expect((await sum(page)).includes('8 sur 8'), `a ninth part was accepted: ${await sum(page)}`)
  }],
  ['21-finger-halfway', async ({ page, view }) => {
    await page.waitForTimeout(900)
    const let_go = await swipe(page, view, 0.2, false)
    page.__let = let_go
  }],
  ['22-falls-open', async ({ page, expect }) => {
    await page.__let()
    await page.waitForTimeout(600)
    expect((await page.evaluate(() => window.__rig.S)) < 0.01, 'the bread did not fall open after a short pull')
  }],
  ['23-swipe-roll', async ({ page, view, expect }) => {
    await swipe(page, view, 0.8)
    await page.waitForTimeout(200)
    expect(await page.evaluate(() => window.__rig.S > 1), 'a long pull did not roll the bread')
  }],
  ['24-on-the-plate', async ({ page, view, expect }) => {
    if (view.reduced) return
    await page.locator('.wait strong').waitFor({ timeout: 4000 })
    await page.waitForFunction(() => window.__rig.under > 0.5, null, { timeout: 6000 })
    expect(await page.evaluate(() => window.__rig.cut === 0), 'it was cut before it was cooked')
  }],
  ['25-flipping', async ({ page, view }) => {
    if (!view.reduced) await page.waitForFunction(() => window.__rig.spin > 1, null, { timeout: 6000 })
  }],
  ['26-second-side', async ({ page, view }) => {
    if (!view.reduced) await page.waitForFunction(() => window.__rig.over > 0.5, null, { timeout: 6000 })
  }],
  ['27-cut', async ({ page, expect }) => {
    await page.getByText('Roulé par toi').waitFor({ timeout: 8000 })
    expect(await page.evaluate(() => window.__rig.under === 1 && window.__rig.over === 1), 'both sides should be cooked')
    await page.waitForTimeout(1500)
    expect((await page.locator('.result p').innerText()).includes('Harissa'), 'the result does not list the ingredients')
  }],
  ['28-reopen', async ({ page, expect }) => {
    await button(page, 'Rouvrir').click()
    await page.waitForTimeout(2300)
    expect((await sum(page)).includes('8 sur 8'), 'reopening lost the ingredients')
  }],
  ['29-skip-and-pack', async ({ page, tap3d, view, expect }) => {
    await button(page, 'Rouler').click()
    await page.waitForTimeout(700)
    if (!view.reduced) await tap3d('bread')
    await page.getByText('Roulé par toi').waitFor({ timeout: 900 })
    await page.locator('.result').getByRole('button', { name: /^Ajouter/ }).click()
    await page.waitForTimeout(800)
    expect((await page.locator('.basket').innerText()).includes('2'), 'nothing arrived in the basket')
  }],
  ['30-same-again', async ({ page, view, expect }) => {
    await button(page, 'Le même').click()
    await page.waitForTimeout(view.reduced ? 500 : 3800)
    expect((await sum(page)).includes('8 sur 8'), `"Le même" gave: ${await sum(page)}`)
  }],
  ['32-to-the-menu', async ({ page, view, expect }) => {
    await button(page, 'Rouler').click()
    await page.waitForTimeout(700)
    if (!view.reduced) await page.evaluate(() => window.__stage.where('bread')).then((a) => (view.touch ? page.touchscreen.tap(a.x, a.y) : page.mouse.click(a.x, a.y)))
    await page.locator('.result').getByRole('button', { name: /^Ajouter/ }).click()
    await page.waitForTimeout(700)
    await button(page, 'Le menu').click()
    await page.waitForTimeout(1600)
    expect(await page.locator('#menu h2').evaluate((e) => e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().top > 0), 'Le menu did not open the menu')
    expect(!(await own(page)).locked, 'the page stayed locked after ordering')
  }],
  ['33-bowl-starts-it', async ({ page, view, tap3d, expect }) => {
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(400)
    await scrollTo(page, view, 1)
    await tap3d('item-frites')
    await page.waitForTimeout(900)
    expect((await sum(page)).includes('1 sur 8'), 'tapping a bowl at the end of the scroll did not start the builder')
    for (const id of ['mayo', 'algerienne']) await tap3d(`item-${id}`), await page.waitForTimeout(90)
    await page.waitForTimeout(1300)
    expect((await sum(page)).includes('3 sur 8'), `the new sauces gave: ${await sum(page)}`)
  }],
  ['34-closed-again', async ({ page }) => {
    await button(page, 'Fermer').click()
    await page.waitForTimeout(500)
  }],
  // Four recipe buttons once covered the bowls here (found while filming, 2026-12-20).
  ['35-second-mlewi', async ({ page, tap3d, expect }) => {
    await tap3d('item-harissa')
    await page.waitForTimeout(1300)
    for (let i = 0; i < 8 && !(await page.getByRole('button', { name: 'Un de plus' }).isVisible()); i++) await button(page, 'Annuler').click(), await page.waitForTimeout(150)
    await page.getByRole('button', { name: 'Un de plus' }).click()
    await tap3d('item-harissa')
    await page.waitForTimeout(1300)
    await button(page, 'Rouler').click()
    await page.waitForFunction(() => { const s = window.__build.getState(); return s.at === 1 && s.phase === 'fill' && window.__rig.send === 0 }, null, { timeout: 20000 })
    await page.waitForTimeout(2500)
    const { top, names } = await page.evaluate(() => {
      const of = (q) => [...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect())
      return { top: of('.stage .bottom')[0].top, names: Math.max(...of('.tag').map((r) => r.bottom)) }
    })
    expect(top > names, `the buttons cover the names of the bowls by ${Math.round(names - top)} px`)
  }],
  // Without motion the bread once stayed rolled up here (2026-12-20).
  ['36-modifier-opens-it', async ({ page, expect }) => {
    await button(page, 'Fermer').click()
    await page.waitForTimeout(600)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(600)
    await button(page, 'Modifier').first().click()
    await page.waitForFunction(() => window.__build.getState().mode === 'build', null, { timeout: 8000 })
    await page.waitForTimeout(900)
    expect(await page.evaluate(() => window.__rig.S === 0 && window.__rig.over === 0), 'Modifier did not open the bread')
  }],
]

export const plainSteps = [
  ['1-start', async () => {}],
  ['2-built', async ({ page, expect }) => {
    for (const n of ['Harissa', 'Thon', 'Fromage']) await page.getByRole('button', { name: new RegExp(`^${n}`) }).click()
    expect((await sum(page)).includes('3 sur 8'), 'plain buttons do not add')
  }],
  ['3-result', async ({ page }) => button(page, 'Rouler').click()],
  ['4-basket', async ({ page, expect }) => {
    await page.locator('.result').getByRole('button', { name: /^Ajouter/ }).click()
    expect((await page.locator('.basket').innerText()).includes('1'), 'nothing arrived in the basket')
  }],
]
