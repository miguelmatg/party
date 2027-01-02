/* «Moscas»: aplastar moscas en el móvil sin tocar a las abejas. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  DURA, ENTRE_GOLPES, bichos, centro, cuenta, golpe, moscas as puro, puntos,
  type Estado, type Jugada, type Reto,
} from './moscas-reglas.ts';
import { recordado } from './guardado.ts';
import type { Juego, PropsMovil, PropsPantalla } from './tipos.ts';
import './moscas.css';

export { puro as moscas };

const O = '#17324d', CREMA = '#fff8e6';

/* Los dos, vistos desde arriba: la mosca negra de ojos rojos y la abeja amarilla a rayas. */
function Mosca() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M23 30l-13-6-4 3M22 38l-14 2-3 6M25 45l-9 10M41 30l13-6 4 3M42 38l14 2 3 6M39 45l9 10" fill="none" stroke={O} stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      <g class="mo-alas" fill="#d9f4ff" fill-opacity=".9" stroke={O} stroke-width="2.5">
        <ellipse cx="16" cy="40" rx="15" ry="8" transform="rotate(-38 16 40)" />
        <ellipse cx="48" cy="40" rx="15" ry="8" transform="rotate(38 48 40)" />
      </g>
      <ellipse cx="32" cy="39" rx="12.5" ry="18" fill="#3a4258" stroke={CREMA} stroke-width="6" />
      <ellipse cx="32" cy="39" rx="12.5" ry="18" fill="#3a4258" stroke={O} stroke-width="3" />
      <path d="M23 42q9 5 18 0M25 49q7 4 14 0" fill="none" stroke="#6b7590" stroke-width="2.5" stroke-linecap="round" />
      <g fill="#e8313f" stroke={O} stroke-width="3"><circle cx="23.5" cy="20" r="9.5" /><circle cx="40.5" cy="20" r="9.5" /></g>
      <g fill="#fff"><circle cx="20.5" cy="17" r="3" /><circle cx="37.5" cy="17" r="3" /></g>
    </svg>
  );
}

function Abeja() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M27 14q-3-9-10-9M37 14q3-9 10-9" fill="none" stroke={O} stroke-width="3" stroke-linecap="round" />
      <g fill={O}><circle cx="16" cy="5.5" r="3.5" /><circle cx="48" cy="5.5" r="3.5" /><path d="M27 54l5 10 5-10z" /></g>
      <g class="mo-alas" fill="#fff" stroke={O} stroke-width="2.5">
        <ellipse cx="13" cy="28" rx="13" ry="10" transform="rotate(25 13 28)" />
        <ellipse cx="51" cy="28" rx="13" ry="10" transform="rotate(-25 51 28)" />
      </g>
      <ellipse cx="32" cy="37" rx="18" ry="20" fill="#ffd21f" />
      <path d="M15.5 40q16.5 7 33 0l-2 8q-14.5 6-29 0zM21 53q11 4 22 0q-11 9-22 0z" fill={O} />
      <ellipse cx="32" cy="37" rx="18" ry="20" fill="none" stroke={O} stroke-width="3.5" />
      <g fill="#fff" stroke={O} stroke-width="2"><circle cx="25" cy="27" r="6" /><circle cx="39" cy="27" r="6" /></g>
      <g fill={O}><circle cx="26" cy="28" r="2.8" /><circle cx="38" cy="28" r="2.8" /></g>
      <path d="M27 35q5 4 10 0" fill="none" stroke={O} stroke-width="2.5" stroke-linecap="round" />
    </svg>
  );
}

/* La mosca aplastada: plana, con los ojos en aspa y la lengua fuera. */
function Plasta() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 7l7 10 13-6-3 14 13 5-11 8 8 13-15-1-2 13-10-9-10 9-2-13-15 1 8-13L2 30l13-5-3-14 13 6z" fill="#b6d94c" stroke={O} stroke-width="3" stroke-linejoin="round" />
      <g fill="#d9f4ff" stroke={O} stroke-width="2.5"><ellipse cx="14" cy="38" rx="11" ry="6" /><ellipse cx="50" cy="38" rx="11" ry="6" /></g>
      <ellipse cx="32" cy="33" rx="18" ry="14" fill="#3a4258" stroke={O} stroke-width="3" />
      <g fill={CREMA} stroke={O} stroke-width="2"><circle cx="24" cy="28" r="7" /><circle cx="40" cy="28" r="7" /></g>
      <path d="M21 25l6 6M27 25l-6 6M37 25l6 6M43 25l-6 6" stroke={O} stroke-width="2.4" stroke-linecap="round" />
      <path d="M27 39h10v10q-5 7-10 0z" fill="#ff7f9c" stroke={O} stroke-width="2.5" stroke-linejoin="round" />
      <path d="M32 40v9" stroke={O} stroke-width="1.5" />
    </svg>
  );
}

function Matamoscas() {
  return (
    <svg viewBox="0 0 80 130" aria-hidden="true">
      <path d="M40 66v58" stroke={O} stroke-width="13" stroke-linecap="round" />
      <path d="M40 66v58" stroke="#dca063" stroke-width="6" stroke-linecap="round" />
      <rect x="7" y="6" width="66" height="68" rx="20" fill="#f0476b" fill-opacity=".85" stroke={O} stroke-width="5" />
      <path d="M22 16v48M34 12v56M46 12v56M58 16v48M13 26h54M11 40h58M13 54h54" stroke={CREMA} stroke-width="3" stroke-linecap="round" />
    </svg>
  );
}

/* La mano picada, hinchada como un globo. */
function Mano() {
  return (
    <svg viewBox="0 0 120 150" aria-hidden="true">
      <path d="M38 148v-24C18 112 4 90 8 78s18-8 24 6l2-52c1-16 20-16 21 0l2 26 3-40c1-16 21-15 21 1l-2 40 8-28c5-14 22-9 19 6l-6 34c8-14 22-8 17 5l-13 40q-4 12-16 18v14z" fill="#ff8d7d" stroke={O} stroke-width="5" stroke-linejoin="round" />
      <circle cx="66" cy="103" r="17" fill="#f0476b" />
      <circle cx="60" cy="97" r="5" fill="#ffc2b8" />
      <path d="M66 103l9 9" stroke={O} stroke-width="4" stroke-linecap="round" />
    </svg>
  );
}


/* Dónde se posan en el móvil, visto desde arriba: la tarta, la sandía o la calva. */
function Fondo({ lugar }: { lugar: number }) {
  return (
    <svg class="mo-fondo" viewBox="0 0 300 375" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {lugar === 0 ? (
        <>
          <path d="M0 0h300v375H0z" fill="#ffe3ec" />
          <g fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round" opacity=".9">
            <path d="M-10 60q40-34 80 0t80 0t80 0t80 0" /><path d="M-10 190q40-34 80 0t80 0t80 0t80 0" /><path d="M-10 320q40-34 80 0t80 0t80 0t80 0" />
          </g>
          <g stroke={O} stroke-width="3" opacity=".65">
            {[[40, 120], [255, 40], [170, 140], [80, 255], [240, 260], [150, 355]].map(([x, y]) => (
              <g key={x}><circle cx={x} cy={y} r="13" fill="#e8313f" /><path d={`M${x} ${y! - 12}q2-12 13-16`} fill="none" /><circle cx={x! - 4} cy={y! - 4} r="3.5" fill="#fff" stroke="none" /></g>
            ))}
          </g>
          <g stroke-width="6" stroke-linecap="round" opacity=".6">
            <path d="M100 30l9 8M200 100l-9 9M30 210l11 3M270 160l4 11M130 240l-10 6" stroke="#2f6fed" />
            <path d="M60 340l9-7M190 220l11 4M280 340l-8 8M110 105l3 11M215 320l-11-4" stroke="#37a84e" />
          </g>
        </>
      ) : lugar === 1 ? (
        <>
          <path d="M0 0h300v375H0z" fill="#ff6b6b" />
          <g fill="#ff8a80"><ellipse cx="80" cy="90" rx="90" ry="55" /><ellipse cx="230" cy="280" rx="80" ry="60" /></g>
          <g fill="#5a2230" opacity=".7">
            {[[50, 60, -30], [190, 45, 20], [260, 130, 50], [110, 160, 10], [35, 250, 35], [200, 210, -20], [130, 330, -45], [265, 345, 15]].map(([x, y, g]) => (
              <path key={x} d="M0-11C7-3 9 10 0 11S-7-3 0-11z" transform={`translate(${x} ${y}) rotate(${g})`} />
            ))}
          </g>
        </>
      ) : (
        <>
          <path d="M0 0h300v375H0z" fill="#f4bd94" />
          <ellipse cx="150" cy="170" rx="150" ry="190" fill="#ffd3ae" />
          <g fill="#fff" opacity=".5"><ellipse cx="85" cy="85" rx="48" ry="26" transform="rotate(-35 85 85)" /><circle cx="135" cy="52" r="10" /></g>
          <g fill="none" stroke="#7a5138" stroke-width="3" stroke-linecap="round">
            <path d="M150 190q-6-30 16-40M158 192q10-26 34-22M143 193q-18-22-36-14" />
            <path d="M0 60q30 10 20 40q30 0 14 34M300 60q-30 10-20 40q-30 0-14 34M0 250q30 6 16 36q28 6 10 40M300 250q-30 6-16 36q-28 6-10 40" stroke="#8d8d99" stroke-width="8" />
          </g>
          <g fill="#e39d78"><circle cx="230" cy="220" r="5" /><circle cx="70" cy="290" r="4" /><circle cx="215" cy="80" r="3" /></g>
        </>
      )}
    </svg>
  );
}

/* ---------- Móvil ---------- */

const PRACTICA_BICHOS = 6;

interface Guardado extends Estado { desde: number }
interface Golpe { n: number; x: number; y: number; t: number; dado: number }

interface PropsTablero {
  reto: Reto; ayuda: boolean; partida: string; n?: number;
  alTerminar?(j: Jugada | null): void; alMarcar?(t: string): void; conexion?: number; otra?(): void;
}

/* La cuenta sin letras: cada bicho con cuántos y lo que vale, y el total. */
function Suma({ j }: { j: Jugada }) {
  const signo = (n: number) => (n < 0 ? `−${-n}` : `${n}`);
  return (
    <div class="mo-suma">
      <p><Mosca /><span>{j.moscas} × 1</span><b>{j.moscas}</b></p>
      <p class="mo-resta"><Abeja /><span>{j.abejas} × −2</span><b>{signo(-2 * j.abejas)}</b></p>
      <p class="mo-total">{signo(puntos(j))}</p>
    </div>
  );
}

/* Una tanda: la de verdad, de 20 segundos, o la de la práctica, de seis bichos. */
function Tablero({ reto, ayuda, partida, n, alTerminar, alMarcar, conexion, otra }: PropsTablero) {
  const lista = useMemo(() => bichos(reto, ayuda, n), [reto.semilla, reto.abejas, ayuda, n]);
  const ultimo = lista[lista.length - 1]!;
  const dura = n ? ultimo.sale + ultimo.dura : DURA;
  const [tanda] = useState(() => {
    const caja = recordado<Guardado>(partida, () => ({ desde: Date.now(), dados: [], suma: 0, castigo: 0 }));
    const inicio = performance.now() - Math.max(0, Date.now() - caja.valor.desde);
    /* Manda el reloj de la página, y el de pared por si aquel se ha parado durmiendo. */
    return { caja, reloj: () => Math.max(performance.now() - inicio, Date.now() - caja.valor.desde) };
  });
  const [, setTic] = useState(0);
  const repinta = () => setTic((v) => v + 1);
  const golpes = useRef<Golpe[]>([]);
  const avisado = useRef(false);
  const t = tanda.reloj();
  const estado = tanda.caja.valor;
  const fin = t >= dura;
  const llevo = cuenta(lista, estado);
  const castigado = !fin && t < estado.castigo;

  /* Se repinta solo cuando algo cambia: sale o se va un bicho, se borra un golpe o se deshincha la mano. */
  useEffect(() => {
    if (fin) return;
    let cuando = dura;
    const mira = (x: number) => { if (x > t && x < cuando) cuando = x; };
    lista.forEach((b) => { mira(b.sale); mira(b.sale + b.dura); });
    golpes.current.forEach((g) => { mira(g.t + 220); mira(g.t + 600); });
    mira(estado.castigo);
    const espera = window.setTimeout(repinta, Math.max(0, cuando - tanda.reloj()) + 2);
    document.addEventListener('visibilitychange', repinta);
    window.addEventListener('pageshow', repinta);
    return () => { clearTimeout(espera); document.removeEventListener('visibilitychange', repinta); window.removeEventListener('pageshow', repinta); };
  });

  useEffect(() => {
    if (!fin || avisado.current || !alTerminar) return;
    avisado.current = true;
    alTerminar(llevo.moscas ? llevo : null);
  }, [fin]);

  useEffect(() => alMarcar?.(`${puntos(llevo)}`), [puntos(llevo), conexion]);

  const toque = (el: HTMLElement, cx: number, cy: number) => {
    const ahora = tanda.reloj();
    const antes = golpes.current[golpes.current.length - 1];
    if (ahora >= dura || ahora < tanda.caja.valor.castigo || (antes && ahora - antes.t < ENTRE_GOLPES)) return;
    const caja = el.getBoundingClientRect();
    const x = cx - caja.left - el.clientLeft, y = cy - caja.top - el.clientTop;
    const r = golpe(lista, tanda.caja.valor, ayuda, ahora, x, y, el.clientWidth, el.clientHeight);
    if (r.dado >= 0) tanda.caja.cambiar({ ...r.estado, desde: tanda.caja.valor.desde });
    golpes.current = golpes.current.slice(-4).concat({ n: antes ? antes.n + 1 : 0, x, y, t: ahora, dado: r.dado });
    repinta();
  };
  /* Solo el primer dedo. iOS 12 no tiene PointerEvent. */
  const oir = 'PointerEvent' in window
    ? { onPointerDown: (e: PointerEvent) => { if (e.isPrimary) toque(e.currentTarget as HTMLElement, e.clientX, e.clientY); } }
    : { onTouchStart: (e: TouchEvent) => { e.preventDefault(); const d = e.touches[0]!; if (e.touches.length === 1) toque(e.currentTarget as HTMLElement, d.clientX, d.clientY); } };

  const sitio = (s: number) => { const [x, y] = centro(s); return { left: `${x * 100}%`, top: `${y * 100}%` }; };

  return (
    <div class={`mo-movil${otra ? ' mo-practica' : ''}`}>
      <div class="mo-marcador">
        <span class="mo-cuenta"><Mosca /><b>{llevo.moscas}</b></span>
        <span class="mo-tiempo"><i style={{ animationDuration: `${dura}ms`, animationDelay: `-${Math.round(Math.min(t, dura))}ms` }} key={dura} /></span>
        <span class="mo-cuenta mo-picotazos"><Abeja /><b>{llevo.abejas}</b></span>
      </div>
      <div class="mo-tablero" {...oir}>
        <Fondo lugar={reto.lugar} />
        {!fin && lista.map((b, i) => (t >= b.sale && t < b.sale + b.dura && estado.dados.indexOf(i) < 0 ? (
          <div class={`mo-bicho ${b.abeja ? 'mo-abeja' : 'mo-mosca'}`} key={i} style={sitio(b.sitio)}>
            <div style={{ transform: `rotate(${(i * 47) % 50 - 25}deg)` }}><div class="mo-vivo">{b.abeja ? <Abeja /> : <Mosca />}</div></div>
          </div>
        ) : null))}
        {!fin && golpes.current.map((g) => (g.dado >= 0 && t < g.t + 600 ? (
          <div class={`mo-bicho ${lista[g.dado]!.abeja ? 'mo-enfado' : 'mo-plasta'}`} key={`p${g.n}`} style={sitio(lista[g.dado]!.sitio)}>
            {lista[g.dado]!.abeja ? <Abeja /> : <Plasta />}
          </div>
        ) : null))}
        {golpes.current.map((g) => (t < g.t + 220 ? <div class="mo-golpe" key={`g${g.n}`} style={{ left: `${g.x}px`, top: `${g.y}px` }}><Matamoscas /></div> : null))}
        {castigado && (
          <div class="mo-hinchada" key={estado.castigo}><Mano /><b>¡Ay!</b></div>
        )}
        {fin && (
          <div class="mo-cartel">
            {llevo.moscas || llevo.abejas ? <Suma j={llevo} /> : <p>Ni una</p>}
            {otra && <button type="button" onClick={otra}>Otra vez</button>}
          </div>
        )}
      </div>
    </div>
  );
}

function Movil({ reto, ayuda, practica, partida, alTerminar, alMarcar, conexion }: PropsMovil<Reto, Jugada>) {
  /* En la práctica los bichos son otros cada vez: los del reto no se enseñan. */
  const [intento, setIntento] = useState<{ v: number; reto: Reto } | null>(null);
  const probar = () => setIntento((a) => ({ v: a ? a.v + 1 : 0, reto: { semilla: Math.floor(Math.random() * 1e9), abejas: 2, lugar: reto.lugar } }));
  if (!practica) return <Tablero reto={reto} ayuda={ayuda} partida={partida} alTerminar={alTerminar} alMarcar={alMarcar} conexion={conexion} />;
  if (intento) return <Tablero key={intento.v} reto={intento.reto} ayuda={ayuda} partida="" n={PRACTICA_BICHOS} otra={probar} />;
  return (
    <div class="mo-movil mo-practica">
      <div class="mo-tablero">
        <Fondo lugar={reto.lugar} />
        <div class="mo-cartel">
          <div class="mo-leyenda">
            <span><Mosca /><b class="mo-si">✔</b></span>
            <span><Abeja /><b class="mo-no">✘</b></span>
          </div>
          <button type="button" onClick={probar}>Probar</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Pantalla ---------- */

/* El sitio, de frente y en grande. */
function Lugar({ lugar }: { lugar: number }) {
  return (
    <svg class="mo-lugar" viewBox="0 0 320 240" aria-hidden="true">
      <ellipse cx="160" cy="222" rx="150" ry="14" fill={O} opacity=".22" />
      {lugar === 0 ? (
        <g stroke={O} stroke-width="5" stroke-linejoin="round">
          <ellipse cx="160" cy="208" rx="145" ry="20" fill={CREMA} />
          <path d="M40 120v80c0 16 54 24 120 24s120-8 120-24v-80z" fill="#f3c77f" />
          <path d="M40 152c30 20 210 20 240 0v18c-30 20-210 20-240 0z" fill="#f0476b" />
          <path d="M40 120c0-22 54-36 120-36s120 14 120 36v18q-12 22-24 2q-10 34-24 4q-16 22-30 4q-14 40-28 2q-16 18-30 0q-16 36-30-2q-14 20-28-4q-14 18-22-6z" fill="#ffb3c7" />
          <path d="M152 100V56h16v44z" fill="#2f6fed" /><path d="M154 66l12 8M154 82l12 8" stroke="#fff" stroke-width="4" />
          <path d="M160 22c14 16 12 30 0 30s-14-14 0-30z" fill="#ffcf3f" />
          {[75, 112, 208, 245].map((x, i) => <circle key={x} cx={x} cy={i % 3 ? 110 : 116} r="15" fill="#e8313f" />)}
          <g fill="#fff" stroke="none"><circle cx="70" cy="111" r="4" /><circle cx="107" cy="105" r="4" /><circle cx="203" cy="105" r="4" /><circle cx="240" cy="111" r="4" /></g>
        </g>
      ) : lugar === 1 ? (
        <g stroke={O} stroke-width="5" stroke-linejoin="round">
          <path d="M14 70h292c0 90-66 154-146 154S14 160 14 70z" fill="#2f8f3e" />
          <path d="M30 70h260c-2 80-60 136-130 136S32 150 30 70z" fill="#e8f7c9" stroke="none" />
          <path d="M44 70h232c-4 70-54 120-116 120S48 140 44 70z" fill="#ff5d63" />
          <g fill={O} stroke="none">
            {[[90, 100, 25], [140, 116, 5], [195, 108, -15], [236, 94, -30], [118, 150, 20], [172, 158, -8], [212, 138, -25]].map(([x, y, g]) => (
              <path key={x} d="M0-10C6-3 8 9 0 10S-6-3 0-10z" transform={`translate(${x} ${y}) rotate(${g})`} />
            ))}
          </g>
        </g>
      ) : (
        <g stroke={O} stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
          <path d="M60 240c4-40 40-52 100-52s96 12 100 52z" fill="#33415f" />
          <path d="M92 196l110 44h34L120 190z" fill="#ffcf3f" />
          <g fill="#ffd3ae"><circle cx="70" cy="128" r="18" /><circle cx="250" cy="128" r="18" /></g>
          <path d="M74 112C74 40 112 14 160 14s86 26 86 98c0 66-40 96-86 96s-86-30-86-96z" fill="#ffd3ae" />
          <g fill="#b9bdc9"><path d="M76 132c-20-6-18-44 4-50-2 14 10 14 6 30z" /><path d="M244 132c20-6 18-44-4-50 2 14-10 14-6 30z" /></g>
          <ellipse cx="124" cy="50" rx="26" ry="13" transform="rotate(-28 124 50)" fill="#fff" stroke="none" opacity=".7" />
          <path d="M158 16q-6-14 10-14" fill="none" stroke-width="3" />
          <path d="M108 98q16-12 32 0M180 98q16-12 32 0" fill="none" />
          <g fill={O} stroke="none"><circle cx="126" cy="116" r="7" /><circle cx="194" cy="116" r="7" /></g>
          <path d="M152 122q-14 30 8 30t8-30" fill="#f4b48a" />
          <path d="M160 160c-16-14-44-6-56 10 22 2 38 14 56-2 18 16 34 4 56 2-12-16-40-24-56-10z" fill="#8d8d99" />
          <path d="M144 186q16-10 32 0" fill="none" />
        </g>
      )}
    </svg>
  );
}

function Pantalla({ reto }: PropsPantalla<Reto>) {
  return (
    <div class="mo-pantalla">
      <div class="mo-puesto">
        <Lugar lugar={reto.lugar} />
        {[0, 1, 2, 3, 4].map((i) => <div class={`mo-ronda mo-r${i}`} key={i}><div><Mosca /></div></div>)}
      </div>
    </div>
  );
}

/* Enseña qué hacer: el matamoscas aplasta una mosca y, si le da a una abeja, no. Todo en CSS. */
function Demo() {
  return (
    <div class="mo-demo" aria-hidden="true">
      <div class="mo-caso">
        <div class="mo-antes"><Mosca /></div>
        <div class="mo-despues"><Plasta /></div>
        <div class="mo-baja"><Matamoscas /></div>
        <b class="mo-veredicto mo-si">✔</b>
      </div>
      <div class="mo-caso mo-segundo">
        <div class="mo-quieta"><Abeja /></div>
        <div class="mo-baja"><Matamoscas /></div>
        <div class="mo-pica"><Mano /></div>
        <b class="mo-veredicto mo-no">✘</b>
      </div>
    </div>
  );
}

export const juego: Juego<Reto, Jugada> = { ...puro, sinTerminar: 'Ni una', Movil, Pantalla, Demo };
