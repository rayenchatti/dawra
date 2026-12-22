import { Component, useCallback, useMemo, useState, type ReactNode } from 'react'
import { DISHES } from './content/dishes'
import { DRINKS, RESTAURANT, SIDES } from './content/restaurant'
import { isMuted, setMuted, sound } from './kit/sound'
import { hasWebGL } from './kit/support'
import { money } from './scene/items'
import { order, useBuild } from './scene/store'
import { goTo, leaveBuild, startBuild } from './scene/tour'
import { PlainBuilder } from './ui/Builder'
import { Journey } from './ui/Journey'

/** If the 3D part fails for any reason, the plain version takes over. */
class Safe extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(e: unknown) {
    console.error(e)
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

type Row = { id: string; name: string; text: string; price: number; parts?: string[] }
function List({ rows, change }: { rows: Row[]; change?: boolean }) {
  const order = useBuild((s) => s.order)
  return (
    <ul>
      {rows.map((d) => (
        <li key={d.id}>
          <div>
            <b>{d.name}</b>
            <span>{d.text}</span>
          </div>
          {change && (
            <button className="line" aria-label={`Modifier ${d.name}`} onClick={() => startBuild(d.parts)}>
              Modifier
            </button>
          )}
          <button className="full" aria-label={`Ajouter ${d.name}, ${money(d.price)}`} onClick={() => order(d.name, d.price)}>
            {money(d.price)}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Pickup times: as soon as possible, then every quarter of an hour. */
function slots() {
  const t = new Date(Date.now() + 15 * 60000)
  t.setMinutes(Math.ceil(t.getMinutes() / 5) * 5, 0, 0)
  return Array.from({ length: 6 }, (_, i) => new Date(t.getTime() + i * 15 * 60000))
}
const hour = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const pad = (text: string, n: number) => (text.length > n ? text.slice(0, n - 1) + '…' : text.padEnd(n))

type Ticket = { no: string; name: string; at: Date; made: Date; lines: { qty: number; name: string; parts?: string; price: number }[]; total: number }

/** The basket, then a name and a time, then the kitchen ticket. Nothing is sent anywhere: it is a demo. */
function Basket({ close }: { close: () => void }) {
  const { basket, unorder, clear } = useBuild()
  const [step, setStep] = useState<'list' | 'form' | 'ticket'>('list')
  const [name, setName] = useState('')
  const [when, setWhen] = useState(0)
  const [missing, setMissing] = useState(false)
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const times = useMemo(slots, [])
  const total = basket.reduce((n, l) => n + l.price, 0)

  const place = () => {
    if (!name.trim()) return setMissing(true)
    // Same mlewi twice is one line with 2 in front, like a real ticket.
    const lines: Ticket['lines'] = []
    for (const l of basket) {
      const parts = l.itemIds ? order(l.itemIds).map((x) => x.name + (x.qty > 1 ? ` x${x.qty}` : '')).join(', ') : undefined
      const plain = l.name.replace(/, \d+ sur \d+$/, '')
      const same = lines.find((x) => x.name === plain && x.parts === parts)
      if (same) (same.qty++, (same.price += l.price))
      else lines.push({ qty: 1, name: plain, parts, price: l.price })
    }
    setTicket({ no: String(1 + (Math.floor(Date.now() / 60000) % 97)).padStart(3, '0'), name: name.trim(), at: times[when], made: new Date(), lines, total })
    setStep('ticket')
    clear()
    sound.print()
  }

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Panier" onKeyDown={(e) => e.key === 'Escape' && close()} onClick={(e) => e.target === e.currentTarget && close()}>
      {step === 'list' && (
        <div>
          <h2>Panier</h2>
          {basket.length === 0 && <p>Rien pour l’instant.</p>}
          <ul>
            {basket.map((l, i) => (
              <li key={i}>
                <div>
                  <b>{l.name}</b>
                  <span>{l.itemIds ? order(l.itemIds).map((x) => x.name).join(', ') + ' · ' : ''}{money(l.price)}</span>
                </div>
                <button className="line" aria-label={`Enlever ${l.name}`} onClick={() => unorder(i)}>
                  Enlever
                </button>
              </li>
            ))}
          </ul>
          <p className="total">
            <b>Total</b> <b>{money(total)}</b>
          </p>
          <div className="row">
            <button className="quiet" onClick={close}>
              Continuer
            </button>
            <button className="main" autoFocus disabled={!basket.length} onClick={() => setStep('form')}>
              Commander
            </button>
          </div>
        </div>
      )}
      {step === 'form' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            place()
          }}
        >
          <h2>À emporter</h2>
          <label>
            Ton prénom
            <input value={name} autoFocus autoComplete="given-name" maxLength={20} onChange={(e) => (setName(e.target.value), setMissing(false))} aria-invalid={missing} />
          </label>
          {missing && <p className="missing">Ton prénom, pour t’appeler au comptoir.</p>}
          <label>
            Tu passes à
            <select value={when} onChange={(e) => setWhen(+e.target.value)}>
              {times.map((t, i) => (
                <option key={i} value={i}>
                  {i ? hour(t) : `Dès que possible, vers ${hour(t)}`}
                </option>
              ))}
            </select>
          </label>
          <p className="total">
            <b>À payer sur place</b> <b>{money(total)}</b>
          </p>
          <small>{RESTAURANT.demo}</small>
          <div className="row">
            <button type="button" className="quiet" onClick={() => setStep('list')}>
              Retour
            </button>
            <button className="main">Envoyer en cuisine</button>
          </div>
        </form>
      )}
      {step === 'ticket' && ticket && (
        <div className="printed">
          <h2 className="sr">Ta commande</h2>
          <div className="slot" aria-hidden="true" />
          <div className="feed">
            <pre className="ticket" aria-label={`Ticket numéro ${ticket.no}`}>
              <b className="big">{RESTAURANT.name.toUpperCase()}</b>
              {'\n'}
              {RESTAURANT.line}
              {'\n'}
              {RESTAURANT.address}
              {'\n' + '-'.repeat(32) + '\n'}
              <b className="big">N° {ticket.no}</b>
              {'\n'}
              {pad('À emporter, ' + hour(ticket.at), 22) + ticket.made.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }).padStart(10)}
              {'\n'}
              Pour : <b>{ticket.name}</b>
              {'\n' + '-'.repeat(32) + '\n'}
              {ticket.lines.map((l, i) => (
                <span key={i}>
                  {String(l.qty).padEnd(3) + pad(l.name, 21) + l.price.toFixed(2).replace('.', ',').padStart(8)}
                  {'\n'}
                  {l.parts && (
                    <i>
                      {wrap(l.parts, 29).map((x) => '   ' + x).join('\n')}
                      {'\n'}
                    </i>
                  )}
                </span>
              ))}
              {'-'.repeat(32) + '\n'}
              <b>{pad('TOTAL', 22) + (money(ticket.total)).padStart(10)}</b>
              {'\n' + '-'.repeat(32) + '\n'}
              <span className="bars" aria-hidden="true" />
              {'\nMerci ! Ça roule.\n'}
              <small>DÉMO, restaurant fictif.{'\n'}Rien n’a été envoyé.</small>
            </pre>
          </div>
          <button className="main" autoFocus onClick={close}>
            Fermer
          </button>
        </div>
      )}
    </div>
  )
}
/** Cuts text into lines of at most n letters, at spaces. */
function wrap(text: string, n: number) {
  const out = ['']
  for (const w of text.split(' ')) {
    if ((out.at(-1)! + ' ' + w).trim().length > n) out.push(w)
    else out[out.length - 1] = (out.at(-1)! + ' ' + w).trim()
  }
  return out
}

export function App() {
  const [can3D, setCan3D] = useState(hasWebGL)
  const [mute, setMute] = useState(isMuted)
  const [open, setOpen] = useState(false)
  const building = useBuild((s) => s.mode === 'build')
  const busy = useBuild((s) => s.mode === 'build' && (s.phase === 'rolling' || s.phase === 'cooking'))
  const count = useBuild((s) => s.basket.length)
  const fail = useCallback(() => {
    document.documentElement.classList.remove('locked')
    useBuild.setState({ mode: 'tour', phase: 'fill' })
    setCan3D(false)
  }, [])

  return (
    <div className={can3D ? 'app' : 'app plain'}>
      <header>
        <h1>{RESTAURANT.name}</h1>
        <div className="tools">
          {building && (
            <button
              className="line"
              aria-pressed={!mute}
              onClick={() => {
                setMuted(!mute)
                setMute(!mute)
              }}
            >
              {mute ? 'Son coupé' : 'Son'}
            </button>
          )}
          <button className="line" hidden={busy} onClick={() => (building ? leaveBuild() : goTo('menu'))}>
            {building ? 'Fermer' : 'Menu'}
          </button>
          <button className="full basket" onClick={() => setOpen(true)}>
            Panier {count}
          </button>
        </div>
      </header>

      <main>
        {can3D ? (
          <Safe onFail={fail}>
            <Journey onLost={fail} />
          </Safe>
        ) : (
          <PlainBuilder />
        )}
        <section id="menu" className="page">
          <h2>Le menu</h2>
          <List rows={DISHES} change={can3D} />
          <h3>À côté</h3>
          <List rows={SIDES} />
          <h3>À boire</h3>
          <List rows={DRINKS} />
        </section>
        <section className="page dark">
          <h2>On est là</h2>
          <p>{RESTAURANT.address}</p>
          {RESTAURANT.hours.map(([day, time]) => (
            <p key={day}>
              {day}, {time}
            </p>
          ))}
          <small>{RESTAURANT.demo}</small>
        </section>
      </main>
      {open && <Basket close={() => setOpen(false)} />}
    </div>
  )
}
