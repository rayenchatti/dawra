import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as Press } from 'react'
import { DISHES } from '../content/dishes'
import { prepareSound } from '../kit/sound'
import { itemById, ITEMS, money } from '../scene/items'
import { present, useBuild } from '../scene/store'
import { grabSlide, noPeek, nudge, orderDish, settleSlide, skipIntro, spinHero, startBuild, tapBelt, tour, wake, watchScroll } from '../scene/tour'
import { Builder } from './Builder'

const Scene = lazy(() => import('../scene/Scene'))

/** Sideways finger on the opening. Up and down stays the normal page scroll. */
function drag(e: Press) {
  const s = useBuild.getState()
  if (s.mode !== 'tour' || tour.p > 0.01 || tour.auto || (e.target as Element).closest('button')) return
  noPeek()
  wake()
  // The line-up: any touch brings the first one to the front at once, and the gesture still counts.
  const skipped = skipIntro()
  const id = e.pointerId
  const x0 = e.clientX
  const y0 = e.clientY
  const wide = Math.min(innerWidth, 900)
  let from = 0
  let dragging = false
  let last = x0
  let speed = 0
  let at = performance.now()
  const move = (m: PointerEvent) => {
    if (m.pointerId !== id) return
    const dx = m.clientX - x0
    if (!dragging) {
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(m.clientY - y0)) return
      dragging = true
      from = grabSlide() + dx / wide
    }
    const t = performance.now()
    speed = 0.6 * speed + (0.4 * (m.clientX - last)) / Math.max(1, t - at)
    last = m.clientX
    at = t
    tour.slide = Math.min(from + 1, Math.max(from - 1, from - dx / wide))
    wake()
  }
  const end = (m: PointerEvent) => {
    if (m.pointerId !== id) return
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', end)
    removeEventListener('pointercancel', end)
    if (dragging) {
      const start = Math.round(from)
      if (performance.now() - at > 90) speed = 0
      const flick = Math.abs(speed) > 0.35 ? -Math.sign(speed) * 0.5 : 0
      settleSlide(Math.min(start + 1, Math.max(start - 1, Math.round(tour.slide + flick))))
    } else if (!skipped && m.type === 'pointerup' && tour.p < 0.01 && Math.abs(m.clientX - x0) + Math.abs(m.clientY - y0) < 8) {
      // A neighbour at the edge comes to the front; the one in front turns once.
      const r = (e.currentTarget as HTMLElement | null)?.getBoundingClientRect() ?? { left: 0, top: 0, width: innerWidth, height: innerHeight }
      if (!tapBelt((m.clientX - r.left) / r.width, (m.clientY - r.top) / r.height)) spinHero()
    }
  }
  addEventListener('pointermove', move)
  addEventListener('pointerup', end)
  addEventListener('pointercancel', end)
}

/** Big words are measured and stretched to the full width, whatever font the device has. */
function fitWords() {
  const stage = document.querySelector<HTMLElement>('.stage')
  if (!stage) return
  const w = stage.clientWidth
  const h = stage.clientHeight
  const tall = w / h < 1.1
  document.querySelectorAll<HTMLElement>('.word span').forEach((el) => {
    el.style.transform = 'none'
    el.style.fontSize = '100px'
    const size = (100 * Math.min(w - (tall ? 32 : 64), el.closest('.own') ? h * 0.95 : 1e4)) / el.offsetWidth
    const own = el.closest('.own')
    const want = h * (own ? (tall ? 0.125 : 0.15) : tall ? 0.165 : 0.36)
    el.style.fontSize = `${size}px`
    // Two lines share the space: each one is as high as its letters.
    if (own) el.parentElement!.style.height = `${want * 1.2}px`
    el.style.transform = `scaleY(${Math.min(1.5, Math.max(own ? 0.2 : 0.6, want / (size * 0.78)))})`
  })
}

export function Journey({ onLost }: { onLost: () => void }) {
  const [ready, setReady] = useState(false)
  const track = useRef<HTMLElement>(null)
  const { mode, spot, dish, tourParts, parts, phase, count } = useBuild()
  const shown = mode !== 'build' ? null : phase === 'packed' ? ['C’est', 'emballé'] : phase === 'cut' ? [count > 1 ? 'Roulés' : 'Roulé', 'par toi'] : null
  const building = mode === 'build'
  const top = !building && spot === 'top'
  const end = !building && spot === 'end'
  const own = present(parts).length
  const d = DISHES[dish]
  const kinds = [...new Set(tourParts.map((p) => p.itemId))].reverse()

  useEffect(() => watchScroll(track.current), [])
  useEffect(() => {
    fitWords()
    addEventListener('resize', fitWords)
    return () => removeEventListener('resize', fitWords)
  }, [])
  useLayoutEffect(fitWords, [shown?.[0]])
  useEffect(() => wake(), [dish, own, ready])
  const onReady = useCallback(() => {
    prepareSound()
    setReady(true)
  }, [])

  return (
    <section className="track" ref={track} aria-label="Nos mlewis">
      <div className={building ? 'stage building' : 'stage'} onPointerDown={drag}>
        <div id="cloth" aria-hidden="true">
          <div id="world-a" style={{ background: DISHES[0].color }} />
          <div id="world-b" />
          <p id="word-all" className="word" style={{ color: DISHES[0].ink, visibility: 'hidden' }}>
            <span>Nos mlewis</span>
          </p>
          {DISHES.map((x, i) => (
            <p key={x.id} id={`word-${x.id}`} className="word" style={{ color: x.ink, visibility: i ? 'hidden' : 'visible' }}>
              <span>{x.word}</span>
            </p>
          ))}
          {shown && (
            <div className="own">
              {shown.map((line) => (
                <p key={line} className="word">
                  <span>{line}</span>
                </p>
              ))}
            </div>
          )}
        </div>

        <Suspense fallback={null}>
          <Scene onReady={onReady} onLost={onLost} />
        </Suspense>

        <div className="over">
          {!ready && <p className="loading">On chauffe la plaque…</p>}
          <p id="say-undo" className="beat high">
            On te
            <br />
            le défait
          </p>
          <p id="say-nothing" className="beat low">
            Rien
            <br />
            de caché
          </p>
          {kinds.map((id, k) => {
            const n = tourParts.filter((p) => p.itemId === id).length
            return (
              <p key={id} id={`name-${k}`} className="name">
                {itemById(id).name}
                {n > 1 && ` × ${n}`}
              </p>
            )
          })}
          <p id="say-yours" className="beat yours">
            {own ? '' : 'À toi'}
          </p>
          <div id="tags" aria-hidden="true" hidden={building && useBuild.getState().phase !== 'fill'}>
            {ITEMS.map((i) => {
              const n = building ? present(parts).filter((p) => p.itemId === i.id).length : 0
              return (
                <span key={i.id} id={`tag-${i.id}`} className="tag">
                  {i.name}
                  {n > 0 && <b> {n}</b>}
                </span>
              )
            })}
          </div>
        </div>

        <div className="dock" data-on={top}>
          <div className="about">
            <div className="dots" role="group" aria-label="Choisir un mlewi">
              {DISHES.map((x, i) => (
                <button key={x.id} aria-label={x.name} aria-current={i === dish} onClick={() => nudge(((i - dish + 6) % 4) - 2)} />
              ))}
              <span className="swipe-hint" aria-hidden="true">
                Glisse <i>›</i>
              </span>
            </div>
            <h2 className="sr">{d.name}</h2>
            <p aria-live="polite">{d.text}</p>
          </div>
          <div className="row">
            <button className="full" onClick={orderDish}>
              Ajouter, {money(d.price)}
            </button>
            <button className="line" onClick={() => startBuild('this')}>
              Modifier
            </button>
          </div>
        </div>

        <div className="dock" data-on={end}>
          <div className="row">
            <button className="main" onClick={() => startBuild()}>
              {own ? 'Continuer le tien' : 'Roule le tien'}
            </button>
          </div>
        </div>

        {building && <Builder />}
      </div>
    </section>
  )
}
