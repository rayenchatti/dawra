import { sound } from "../kit/sound";
import { BREAD_PRICE, ITEMS, RECIPES, money } from "../scene/items";
import { again, change, packUp, reopen, rollUp } from "../scene/rig";
import {
  MAX_COUNT,
  allIds,
  freeSlot,
  order,
  present,
  priceOf,
  total,
  useBuild,
  waitingCount,
} from "../scene/store";
import { leaveBuild } from "../scene/tour";

const tap = (id: string) =>
  useBuild.getState().add(id) ? sound.pick() : sound.refuse();

/** The ingredients as buttons: the list without 3D, and for the keyboard in 3D. */
function Parts({ hidden }: { hidden?: boolean }) {
  const ids = present(useBuild((s) => s.parts)).map((p) => p.itemId);
  return (
    <section
      className={hidden ? "parts behind" : "parts"}
      aria-label="Ingrédients"
    >
      {ITEMS.map((i) => {
        const n = ids.filter((id) => id === i.id).length;
        return (
          <button key={i.id} onClick={() => tap(i.id)}>
            <span>{i.name}</span>
            <span>{money(i.price)}</span>
            <span className="count">{n ? `× ${n}` : ""}</span>
          </button>
        );
      })}
    </section>
  );
}

/** Plain page: the rolled one waits, or they are all made and the order is shown. */
function rollPlain() {
  const s = useBuild.getState();
  if (!present(s.parts).length) return s.say("Il est vide !");
  if (s.count > 1 && freeSlot(s) >= 0) return s.send();
  s.cookAll();
  s.setPhase("cut");
}

/** How many mlewis: only before the first one is rolled. */
function Count() {
  const { count, setCount } = useBuild();
  return (
    <div className="count-pick" role="group" aria-label="Combien de mlewis">
      <button
        className="quiet"
        aria-label="Un de moins"
        disabled={count < 2}
        onClick={() => (setCount(count - 1), sound.pick())}
      >
        −
      </button>
      <strong aria-live="polite">
        {count} <small>{count > 1 ? "mlewis" : "mlewi"}</small>
      </strong>
      <button
        className="quiet"
        aria-label="Un de plus"
        disabled={count >= MAX_COUNT}
        onClick={() => (setCount(count + 1), sound.pick())}
      >
        +
      </button>
    </div>
  );
}

function Fill({ plain }: { plain?: boolean }) {
  const { parts, message, undo, fill, count, at, batch } = useBuild();
  const n = present(parts).length;
  const waiting = useBuild(waitingCount);
  // The one just made, to copy.
  const before = batch.filter((b, i) => b && i !== at).at(-1);
  return (
    <div className="bottom">
      {count > 1 && (waiting || n) > 0 && (
        <p className="which">
          Mlewi {at + 1} sur {count}
        </p>
      )}
      {/* Before the second mlewi there are four buttons: the known hint makes room, or they would cover the bowls. */}
      <p
        className={message ? "say strong" : "say"}
        aria-live="polite"
        hidden={!n && !!before && !message}
      >
        {message ||
          (n
            ? plain
              ? ""
              : "Glisse le pain vers le haut pour rouler"
            : "Touche un ingrédient, ou pars d’une recette")}
      </p>
      {!n && (
        <div className={before ? "recipes four" : "recipes"}>
          {before && (
            <button
              className="quiet"
              onClick={() => (fill(before), sound.pick())}
            >
              Le même
            </button>
          )}
          {RECIPES.map((r) => (
            <button
              key={r.name}
              className="quiet"
              onClick={() => (fill(r.parts), sound.pick())}
            >
              {r.name}
            </button>
          ))}
        </div>
      )}
      <footer>
        {!n && !waiting ? (
          <Count />
        ) : (
          <div className="sum">
            <strong>{money(n ? total(parts) : BREAD_PRICE)}</strong>
            <span>{n ? `${n} sur 8` : "Pain seul"}</span>
          </div>
        )}
        {(n > 0 || waiting > 0) && (
          <button
            className="quiet"
            disabled={!n}
            onClick={() => (undo(), sound.undo())}
          >
            Annuler
          </button>
        )}
        <button
          className="main"
          onClick={() => (plain ? rollPlain() : rollUp())}
        >
          Rouler
        </button>
      </footer>
    </div>
  );
}

const focus = (el: HTMLElement | null) => el?.focus({ preventScroll: true });
const names = (ids: string[]) =>
  order(ids)
    .map((l) => l.name + (l.qty > 1 ? ` × ${l.qty}` : ""))
    .join(", ");

/** Several made: each one can go back to the table, and one button takes them all. */
function Many({ plain }: { plain?: boolean }) {
  const s = useBuild();
  const all = allIds(s);
  const sum = all.reduce((n, ids) => n + priceOf(ids), 0);
  const back = (k: number) =>
    plain ? (s.change(k), s.setPhase("fill")) : change(k);
  return (
    <section className="bottom result" aria-label="Tes mlewis">
      <h2 className={plain ? "" : "sr"} tabIndex={-1} ref={focus}>
        Roulés par toi
      </h2>
      {plain ? (
        <ol className="many">
          {all.map((ids, k) => (
            <li key={k}>
              <div>
                <strong>Mlewi {k + 1}</strong>
                <span>{names(ids)}</span>
              </div>
              <span>{money(priceOf(ids))}</span>
              <button className="quiet" onClick={() => back(k)}>
                Changer
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <div className="row change">
          <span>Changer un mlewi</span>
          {all.map((ids, k) => (
            <button
              key={k}
              className="line"
              aria-label={`Changer le mlewi ${k + 1} : ${names(ids)}`}
              onClick={() => back(k)}
            >
              {k + 1}
            </button>
          ))}
        </div>
      )}
      <div className="row">
        <button
          className={plain ? "main" : "full"}
          onClick={() => (plain ? s.pack() : packUp())}
        >
          Ajouter les {all.length}, {money(sum)}
        </button>
      </div>
    </section>
  );
}

function Result({ plain }: { plain?: boolean }) {
  const { parts, phase, basket, setPhase, pack, restart, count } = useBuild();
  const ids = present(parts).map((p) => p.itemId);
  if (phase === "cut" && count > 1) return <Many plain={plain} />;
  if (phase === "cut")
    return (
      <section className="bottom result" aria-label="Ton mlewi">
        <h2 className={plain ? "" : "sr"} tabIndex={-1} ref={focus}>
          Roulé par toi
        </h2>
        <p>
          {order(ids)
            .map((l) => l.name + (l.qty > 1 ? ` × ${l.qty}` : ""))
            .join(", ")}
        </p>
        <div className="row">
          <button
            className={plain ? "quiet" : "line"}
            onClick={() => (plain ? setPhase("fill") : reopen())}
          >
            Rouvrir
          </button>
          <button
            className={plain ? "main" : "full"}
            onClick={() => (plain ? pack() : packUp())}
          >
            Ajouter, {money(total(parts))}
          </button>
        </div>
      </section>
    );
  return (
    <section className="bottom result" aria-label="Dans le panier">
      <h2 className={plain ? "" : "sr"} tabIndex={-1} ref={focus}>
        C’est emballé
      </h2>
      <p>
        {basket.length} dans le panier,{" "}
        {money(basket.reduce((n, l) => n + l.price, 0))}
      </p>
      <div className="row">
        <button
          className={plain ? "quiet" : "line"}
          onClick={() => (plain ? restart(true) : again(true))}
        >
          Le même
        </button>
        <button
          className={plain ? "quiet" : "line"}
          onClick={() => (plain ? restart(false) : again(false))}
        >
          Un autre
        </button>
        {!plain && (
          <button className="full" onClick={() => leaveBuild("menu")}>
            Le menu
          </button>
        )}
      </div>
    </section>
  );
}

/** Everything on screen while somebody makes a mlewi. */
export function Builder() {
  const phase = useBuild((s) => s.phase);
  if (phase === "fill")
    return (
      <>
        <Parts hidden />
        <Fill />
      </>
    );
  if (phase === "cut" || phase === "packed") return <Result />;
  return (
    <div className="bottom wait" aria-live="polite">
      {phase === "cooking" && (
        <>
          <strong>
            Sur la
            <br />
            plaque
          </strong>
          <small>Touche pour passer</small>
        </>
      )}
    </div>
  );
}

/** The same order without any 3D. */
export function PlainBuilder() {
  const phase = useBuild((s) => s.phase);
  return (
    <section className="page" aria-label="Roule le tien">
      <h2>Roule le tien</h2>
      {phase === "cut" || phase === "packed" ? (
        <Result plain />
      ) : (
        <>
          <Parts />
          <Fill plain />
        </>
      )}
    </section>
  );
}
