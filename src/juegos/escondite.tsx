import { useEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { SITIOS, TIEMPO, cuantos, escondite, guion, type Bicho, type Jugada, type Reto } from './escondite-reglas.ts';
import type { Juego, Papel, PropsMovil, PropsPantalla } from './tipos.ts';
import { recordado } from './guardado.ts';
import { sonar } from '../sonido/sonido.ts';
import './escondite.css';

export { escondite };

const O = '#17324d', C = '#fff8e6';

/* Los nueve, en un cuadro de 100 con el suelo en 92: cada uno, cerrado y abierto. */
const DIBUJOS: ((abierto: boolean) => ComponentChildren)[] = [
  /* Barril */
  (a) => (
    <>
      <path d="M25 30Q14 60 25 88Q50 97 75 88Q86 60 75 30Z" fill="#c9772f" />
      <path d="M66 31Q76 60 66 91L75 88Q86 60 75 30Z" fill="#8a4a1c" stroke="none" />
      <path d="M37 36Q31 62 37 90M50 38V92M63 36Q69 62 63 90" fill="none" stroke-width="2" />
      <path d="M21 45Q50 55 79 45L80 53Q50 63 20 53ZM20 70Q50 80 80 70L78 78Q50 88 22 78Z" fill="#aebdd1" />
      <ellipse cx="50" cy="30" rx="25" ry="8" fill={a ? '#10233a' : '#e29a52'} />
      {a ? <ellipse cx="84" cy="20" rx="8" ry="19" transform="rotate(38 84 20)" fill="#e29a52" /> : <ellipse cx="50" cy="30" rx="15" ry="4" fill="none" stroke-width="2" />}
    </>
  ),
  /* Carro de paja */
  (a) => (
    <>
      {a
        ? <><ellipse cx="46" cy="52" rx="32" ry="8" fill="#10233a" /><path d="M2 40q2-18 18-16 8 4 6 16l-6-4-2 9-7-6zM72 26q10-12 22-2 6 10 0 18l-4-7-6 8-3-9z" fill="#ffd23f" /></>
        : <path d="M13 55Q10 34 25 34Q28 14 46 22Q58 10 66 27Q85 24 81 55Z" fill="#ffd23f" />}
      {!a && <path d="M24 46l7-9M44 34l5-9M60 45l9-10M42 49l9-8" fill="none" stroke="#b9820f" stroke-width="3" />}
      <path d="M10 53H84L78 74H17Z" fill="#d99a55" />
      <path d="M13 63H81" fill="none" />
      <path d="M83 58L97 48" fill="none" stroke-width="6" />
      {[30, 66].map((x) => (
        <g key={x}>
          <circle cx={x} cy="76" r="15" fill="#8a4a1c" />
          <circle cx={x} cy="76" r="9" fill="#e9b872" />
          <path d={`M${x} 63V89M${x - 13} 76H${x + 13}`} fill="none" stroke-width="3" />
          <circle cx={x} cy="76" r="3.5" fill="#ffcf3f" />
        </g>
      ))}
    </>
  ),
  /* Arbusto */
  (a) => {
    const mata = (
      <>
        <path d="M50 22C38 8 18 18 20 34C3 38 4 62 16 66C6 82 24 94 38 88H50Z" fill="#43b04a" />
        <path d="M50 22C62 8 82 18 80 34C97 38 96 62 84 66C94 82 76 94 62 88H50Z" fill="#2c8a3c" />
      </>
    );
    return a ? (
      <>
        <ellipse cx="50" cy="68" rx="20" ry="24" fill="#10233a" />
        <path d="M40 30C30 18 12 26 15 42C2 48 4 66 14 70C6 84 22 96 42 90Q24 66 40 30Z" fill="#43b04a" />
        <path d="M60 30C70 18 88 26 85 42C98 48 96 66 86 70C94 84 78 96 58 90Q76 66 60 30Z" fill="#2c8a3c" />
        <g fill="#f0476b" stroke-width="2.5"><circle cx="18" cy="55" r="5" /><circle cx="82" cy="72" r="5" /></g>
      </>
    ) : (
      <>
        {mata}
        <path d="M50 24V86" stroke="#43b04a" stroke-width="4" />
        <path d="M22 44q8-10 18-8M30 70q6-6 14-5" fill="none" stroke="#8ee06a" stroke-width="4" />
        <g fill="#f0476b" stroke-width="2.5"><circle cx="33" cy="54" r="5" /><circle cx="66" cy="40" r="5" /><circle cx="72" cy="68" r="5" /><circle cx="47" cy="76" r="5" /></g>
      </>
    );
  },
  /* Pozo */
  (a) => (
    <>
      <path d="M25 30V62M75 30V62" fill="none" stroke-width="9" />
      <path d="M25 30V62M75 30V62" fill="none" stroke="#b87a3a" stroke-width="3" />
      <path d="M8 32L50 5L92 32Z" fill="#e0443e" />
      <path d="M50 5L92 32H62Z" fill="#a92c35" />
      <path d="M50 32V44" fill="none" stroke-width="2" />
      <path d="M43 44h14l-2 11H45Z" fill="#e9b872" />
      <path d="M18 62V86Q50 100 82 86V62Z" fill="#aebdd1" />
      <path d="M67 68V93L82 86V62Z" fill="#7e8fa8" stroke="none" />
      <path d="M19 74Q50 86 81 74M34 68v10M56 71v10M26 80v9M46 83v10M68 79v11" fill="none" stroke-width="2.5" />
      <ellipse cx="50" cy="62" rx="33" ry="9" fill="#d5deea" />
      <ellipse cx="50" cy="62" rx="24" ry="5.5" fill={a ? '#10233a' : '#b87a3a'} />
      {a ? <ellipse cx="88" cy="80" rx="8" ry="15" transform="rotate(20 88 80)" fill="#b87a3a" /> : <path d="M44 61h12" stroke-width="5" />}
    </>
  ),
  /* Puerta */
  (a) => (
    <>
      <path d="M17 92V40C17-2 83-2 83 40V92Z" fill="#e6d5b0" />
      <path d="M17 44h11M17 64h11M83 44H72M83 64H72M34 13l6 10M66 13l-6 10M50 8v11" fill="none" stroke-width="2.5" />
      <path d="M28 92V41C28 12 72 12 72 41V92Z" fill={a ? '#10233a' : '#2f7fe0'} />
      {a ? (
        <path d="M28 41C30 24 36 20 46 22V92L28 97Z" fill="#2f7fe0" />
      ) : (
        <>
          <path d="M39 23V92M50 19V92M61 23V92" fill="none" stroke="#1d5aa8" stroke-width="2.5" />
          <path d="M28 48h18M28 76h18" stroke-width="5" />
          <circle cx="63" cy="62" r="4.5" fill="#ffcf3f" stroke-width="2.5" />
        </>
      )}
      <path d="M12 92h76v5H12Z" fill="#aebdd1" />
    </>
  ),
  /* Tenderete */
  (a) => (
    <>
      <path d="M13 28V92M87 28V92" fill="none" stroke-width="8" />
      <path d="M13 28V92M87 28V92" fill="none" stroke="#b87a3a" stroke-width="3" />
      <path d="M16 62H84V90H16Z" fill={a ? '#10233a' : '#fff8e6'} />
      {a
        ? <path d="M16 62H34Q30 78 16 90ZM84 62H66Q70 78 84 90Z" fill="#fff8e6" />
        : <path d="M30 63Q35 76 30 89M50 63Q55 76 50 89M70 63Q75 76 70 89" fill="none" stroke="#d9c79c" stroke-width="3" />}
      <path d="M10 55h80v9H10Z" fill="#d99a55" />
      <g stroke-width="2.5"><circle cx="30" cy="50" r="6" fill="#f0476b" /><circle cx="42" cy="49" r="7" fill="#ff9f2e" /><path d="M56 55l5-14h8l5 14Z" fill="#7ac943" /></g>
      <path d="M8 30L18 10H82L92 30Z" fill="#fff8e6" />
      <path d="M18 10H31L25 30H8ZM44 10H56L58 30H42ZM69 10H82L92 30H75Z" fill="#e0443e" />
      <path d="M8 30q8 14 17 0q8 14 17 0q8 14 16 0q8 14 17 0q8 14 17 0" fill="#e0443e" />
    </>
  ),
  /* Baúl */
  (a) => (
    <>
      {a && <path d="M12 52L18 18Q50 6 82 18L88 52Z" fill="#6d3f8f" />}
      {a && <path d="M22 48L26 25Q50 17 74 25L78 48Z" fill="#c98fe0" stroke-width="2.5" />}
      <path d="M12 52H88V90H12Z" fill="#8b4fd0" />
      <path d="M72 53H87V89H72Z" fill="#64359c" stroke="none" />
      {a
        ? <ellipse cx="50" cy="52" rx="38" ry="8" fill="#10233a" />
        : <path d="M12 52C12 22 88 22 88 52Z" fill="#a968e8" />}
      {!a && <path d="M23 40q12-10 28-9" fill="none" stroke="#dcb8ff" stroke-width="4" />}
      <path d={a ? 'M24 60V90M76 60V90' : 'M24 34V90M76 34V90'} fill="none" stroke-width="10" />
      <path d={a ? 'M24 61V89M76 61V89' : 'M24 35V89M76 35V89'} fill="none" stroke="#ffcf3f" stroke-width="5" />
      <path d="M41 58h18v17H41Z" fill="#ffcf3f" />
      <path d="M50 63v7" stroke-width="5" />
    </>
  ),
  /* Columna */
  (a) => (
    <>
      {a && <ellipse cx="34" cy="86" rx="22" ry="8" fill="#10233a" />}
      <g transform={a ? 'translate(14 0) rotate(20 66 90)' : undefined}>
        <path d="M34 24H66L70 80H30Z" fill="#fff3d6" />
        <path d="M57 25H66L70 79H58Z" fill="#d9c08c" stroke="none" />
        <path d="M43 27L41 77M54 27L55 77" fill="none" stroke="#c9ac73" stroke-width="3" />
        <path d="M24 10H76V18H24Z" fill="#fff3d6" />
        <path d="M30 18H70L66 26H34Z" fill="#e6cf9c" />
        <path d="M27 80H73V86H27ZM21 86H79V93H21Z" fill="#e6cf9c" />
      </g>
    </>
  ),
  /* Caseta del perro */
  (a) => (
    <>
      <path d="M19 44H81V92H19Z" fill="#ffb62e" />
      <path d="M66 45H80V91H66Z" fill="#d98a12" stroke="none" />
      <path d="M22 60h13M65 60h13M22 77h11M67 77h11" fill="none" stroke="#b96f06" stroke-width="2.5" />
      <path d="M8 49L50 10L92 49L84 55L50 24L16 55Z" fill="#c23b4e" />
      <path d="M19 45L50 17L81 45" fill="#ffb62e" stroke="none" />
      <path d="M8 49L50 10L92 49L84 55L50 24L16 55Z" fill="#c23b4e" />
      <path d="M34 92V66C34 45 66 45 66 66V92Z" fill={a ? '#10233a' : '#b8642a'} />
      {a
        ? <path d="M70 91L88 82l7 10Z" fill="#b8642a" />
        : <path d="M43 55V91M57 55V91" fill="none" stroke-width="2.5" />}
      <path d="M41 33q4-5 9 0q5-5 9 0q3 5-3 5q-1 5-6 5t-6-5q-6 0-3-5Z" fill={C} stroke-width="2.5" />
    </>
  ),
];

function Sitio({ i, abierto = false }: { i: number; abierto?: boolean }) {
  return (
    <svg class="es-sitio" viewBox="0 0 100 100" aria-hidden="true">
      <ellipse cx="50" cy="93" rx="42" ry="6" fill={O} opacity=".28" />
      <g stroke={O} stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">{DIBUJOS[i]!(abierto)}</g>
    </svg>
  );
}

/* Dónde asoman los ojos en cada sitio, en centésimas. */
const HUECOS: [number, number][] = [[50, 27], [48, 48], [50, 56], [50, 62], [50, 55], [50, 75], [50, 56], [76, 48], [50, 72]];

const Ojos = ({ i }: { i: number }) => (
  <svg class="es-ojos" viewBox="0 0 40 24" style={{ left: `${HUECOS[i]![0] - 20}%`, top: `${HUECOS[i]![1] - 12}%` }}>
    <ellipse cx="20" cy="12" rx="19" ry="11" fill="#10233a" />
    <g fill="#fff"><ellipse cx="13" cy="12" rx="5.5" ry="7" /><ellipse cx="27" cy="12" rx="5.5" ry="7" /></g>
    <g class="es-pupilas" fill="#10233a"><circle cx="13" cy="13" r="3" /><circle cx="27" cy="13" r="3" /></g>
  </svg>
);

/* Lo que aparece en un sitio vacío. */
function Sorpresa({ que }: { que: Bicho }) {
  return (
    <svg class="es-bicho" viewBox="0 0 100 100">
      <g stroke={O} stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
        {que === 'gato' && (
          <>
            <path d="M22 50L18 14L38 28Q50 24 62 28L82 14L78 50Q82 82 50 84Q18 82 22 50Z" fill="#ff9f2e" />
            <path d="M44 27l2 13M56 27l-2 13" fill="none" />
            <g fill="#b6ff9e"><ellipse cx="38" cy="52" rx="7" ry="9" /><ellipse cx="62" cy="52" rx="7" ry="9" /></g>
            <path d="M38 47v10M62 47v10M44 66l6 5l6-5M8 60l20 4M8 74l21-4M92 60l-20 4M92 74l-21-4" fill="none" />
          </>
        )}
        {que === 'gallina' && (
          <>
            <path d="M36 24q0-16 10-10q4-12 12-2q12-4 8 12" fill="#e0443e" />
            <path d="M24 56C18 14 80 10 76 50Q96 84 50 90Q4 84 24 56Z" fill={C} />
            <g fill={O} stroke="none"><circle cx="37" cy="42" r="5.5" /><circle cx="63" cy="42" r="5.5" /></g>
            <path d="M38 52L62 52L50 68Z" fill="#ffb62e" />
            <path d="M46 66q-6 14 4 14t4-14" fill="#e0443e" />
          </>
        )}
        {que === 'raton' && (
          <>
            <g fill="#aebdd1"><circle cx="25" cy="34" r="19" /><circle cx="75" cy="34" r="19" /><path d="M50 88Q18 64 24 46Q34 28 50 30Q66 28 76 46Q82 64 50 88Z" /></g>
            <g fill="#ffb3c6" stroke="none"><circle cx="24" cy="33" r="9" /><circle cx="76" cy="33" r="9" /></g>
            <g fill={O} stroke="none"><circle cx="40" cy="54" r="5" /><circle cx="60" cy="54" r="5" /></g>
            <circle cx="50" cy="82" r="7" fill="#f0476b" />
          </>
        )}
        {que === 'nada' && (
          <g fill={C}><circle cx="30" cy="62" r="17" /><circle cx="70" cy="62" r="17" /><circle cx="50" cy="46" r="22" /><circle cx="50" cy="68" r="16" stroke="none" /></g>
        )}
      </g>
    </svg>
  );
}

const Plaza = ({ clase, casilla }: { clase: string; casilla(i: number): ComponentChildren }) => (
  <div class={`es-plaza ${clase}`}>{SITIOS.map((_, i) => casilla(i))}</div>
);

interface Marcha { desde: number; sitios: number[]; fin: boolean }

/* Elegir: uno si se esconde; `n` si busca. Se acaba con «¡Aquí!» o al agotarse el tiempo. */
function Eleccion({ esconde, n, partida, alAcabar }: { esconde: boolean; n: number; partida: string; alAcabar(j: Jugada | null): void }) {
  const [memoria] = useState(() => recordado<Marcha>(partida, () => ({ desde: Date.now(), sitios: [], fin: false })));
  const [, setTic] = useState(0);
  const repinta = () => setTic((v) => v + 1);
  const { desde, sitios } = memoria.valor;
  const pasado = Date.now() - desde;
  /* En la práctica no hay prisa. */
  const fin = memoria.valor.fin || (!!partida && pasado >= TIEMPO);
  const total = esconde ? 1 : n;
  const quedan = Math.max(1, Math.ceil((TIEMPO - pasado) / 1000));

  useEffect(() => {
    if (fin) alAcabar(memoria.valor.sitios.length ? memoria.valor.sitios : null);
  }, [fin]);
  useEffect(() => {
    if (fin || !partida) return;
    const t = window.setTimeout(repinta, ((TIEMPO - pasado) % 1000 || 1000) + 20);
    return () => clearTimeout(t);
  });

  const toca = (s: number) => {
    if (fin) return;
    const v = memoria.valor.sitios;
    const nuevo = v.indexOf(s) >= 0 ? v.filter((x) => x !== s) : total === 1 ? [s] : v.length < total ? v.concat(s) : v;
    memoria.cambiar({ desde, sitios: nuevo, fin: false });
    repinta();
  };
  const listo = sitios.length === total;

  return (
    <div class={`es-movil${partida ? '' : ' es-practica'}`}>
      <p class="es-titulo">{esconde ? '¡Escóndete!' : `Busca en ${n}`}{partida && !fin && <b class={quedan <= 5 ? 'es-prisa' : ''}>{quedan}</b>}</p>
      <Plaza clase="es-tocable" casilla={(i) => {
        const si = sitios.indexOf(i) >= 0;
        return (
          <button type="button" key={i} class={`es-casilla${si ? ' es-si' : ''}`} aria-pressed={si} aria-label={SITIOS[i]} onClick={() => toca(i)}>
            <Sitio i={i} />
            {si && (esconde ? <Ojos i={i} /> : <span class="es-lupa" />)}
          </button>
        );
      }} />
      <button type="button" class="es-boton" disabled={!listo || fin}
        onClick={() => { memoria.cambiar({ desde, sitios, fin: true }); repinta(); }}>
        {fin ? '¡Hecho!' : listo ? '¡Aquí!' : esconde ? 'Toca un sitio' : `${sitios.length} de ${n}`}
      </button>
    </div>
  );
}

/* En la práctica se ve qué habría pasado: alguien hace el otro papel al azar. */
/* `n`: cuántas miradas hay enfrente cuando se esconde. */
function Ensayo({ esconde, n, sitios, otra }: { esconde: boolean; n: number; sitios: number[]; otra(): void }) {
  const [azar] = useState(() => escondite.reto(Math.random, 0));
  const mirados = esconde ? azar.orden.slice(0, n) : sitios;
  const donde = esconde ? sitios[0]! : azar.sitio;
  const visto = mirados.indexOf(donde) >= 0;
  return (
    <div class="es-movil es-practica">
      <p class="es-titulo">{esconde ? (visto ? 'Te han pillado' : 'No te han visto') : visto ? '¡Pillado!' : 'No estaba ahí'}</p>
      <Plaza clase="es-tocable" casilla={(i) => (
        <div class={`es-casilla${i === donde ? ' es-si' : ''}`} key={i}>
          <Sitio i={i} abierto={mirados.indexOf(i) >= 0} />
          {i === donde ? <Ojos i={i} /> : mirados.indexOf(i) >= 0 && <Sorpresa que={azar.bichos[i]!} />}
        </div>
      )} />
      <button type="button" class="es-boton" onClick={otra}>Otra vez</button>
    </div>
  );
}


function Movil({ practica, partida, alTerminar, alMarcar, conexion, papel }: PropsMovil<Reto, Jugada>) {
  const esconde = papel?.equipo === 0;
  const buscan = papel?.tamanos[1] ?? 1;
  const n = cuantos(buscan, papel?.indice ?? 0);
  const [intento, setIntento] = useState(0);
  const [ensayo, setEnsayo] = useState<number[] | null>(null);
  useEffect(() => alMarcar(esconde ? 'Se esconde' : 'Busca'), [esconde, conexion]);
  if (ensayo) return <Ensayo esconde={esconde} n={buscan > 1 ? 5 : 4} sitios={ensayo} otra={() => { setEnsayo(null); setIntento(intento + 1); }} />;
  return <Eleccion key={intento} esconde={esconde} n={n} partida={practica ? '' : partida}
    alAcabar={practica ? (j) => { setEnsayo(j); alTerminar(j); } : alTerminar} />;
}

/* Los ojos salen en todos por igual, en un orden que no dice nada. */
function Pantalla(_: PropsPantalla<Reto>) {
  const [ojos, setOjos] = useState<number[]>([]);
  useEffect(() => {
    let cola: number[] = [];
    const t = window.setInterval(() => {
      if (!cola.length) cola = escondite.reto(Math.random, 0).orden.slice();
      const uno = cola.pop()!;
      setOjos((v) => [uno, ...v.filter((x) => x !== uno)].slice(0, 2));
    }, 800);
    return () => clearInterval(t);
  }, []);
  return (
    <div class="es-pantalla" aria-hidden="true">
      <Plaza clase="es-grande" casilla={(i) => (
        <div class="es-casilla" key={i}><Sitio i={i} />{ojos.indexOf(i) >= 0 && <Ojos i={i} />}</div>
      )} />
    </div>
  );
}

/* Enseña qué hacer: el dedo toca un sitio, asoman los ojos y la lupa busca. Todo en CSS. */
function Demo(_: PropsPantalla<Reto>) {
  return (
    <div class="es-demo" aria-hidden="true">
      <div class="es-casilla"><Sitio i={0} /></div>
      <div class="es-casilla">
        <div class="es-d-antes"><Sitio i={2} /></div>
        <div class="es-d-despues"><Sitio i={2} abierto /><Sorpresa que="gato" /></div>
      </div>
      <div class="es-casilla">
        <Sitio i={6} />
        <div class="es-d-ojos"><Ojos i={6} /></div>
      </div>
      <svg class="es-d-dedo" viewBox="0 0 60 80"><path d="M20 78C8 62 2 50 6 45s10 1 14 7V10c0-9 13-9 13 0v24c3-5 11-4 12 2 4-3 10-1 10 5v20c0 9-4 13-6 17z" fill="#ffd9b3" stroke={O} stroke-width="4" stroke-linejoin="round" /></svg>
      <svg class="es-d-lupa" viewBox="0 0 60 60"><path d="M36 36l18 18" stroke={O} stroke-width="13" stroke-linecap="round" /><circle cx="24" cy="24" r="19" fill="#bfeaff" stroke={O} stroke-width="6" /></svg>
    </div>
  );
}

interface PropsRevelado { reto: Reto; jugadas: { id: string; papel: Papel; jugada: Jugada | null; nombre: string; imagen: string }[] }

/* Los sitios mirados se abren de uno en uno y al final sale quien estaba escondido. */
function Revelado({ reto, jugadas }: PropsRevelado) {
  const [g] = useState(() => guion(jugadas, reto));
  /* Cada paso son dos momentos: tiembla (impar) y se abre (par). */
  const [m, setM] = useState(0);
  useEffect(() => {
    const momentos = g.pasos.reduce<number[]>((v, p) => v.concat(p.tiembla, p.abre), []);
    const t = momentos.map((ms, k) => window.setTimeout(() => {
      setM(k + 1);
      const p = g.pasos[k >> 1]!;
      if (!(k % 2)) sonar('turno');
      else if (p.sale === 'escondido') sonar(g.encontrado ? 'gana' : 'salida');
      else sonar(p.sale === 'nada' ? 'paso' : p.sale === 'gallina' ? 'oveja' : 'sorpresa');
    }, ms));
    return () => t.forEach(clearTimeout);
  }, []);

  const abiertos = m >> 1;
  const ahora = m ? g.pasos[(m - 1) >> 1]! : null;
  const fin = abiertos === g.pasos.length;
  const quien = (id: string | undefined) => jugadas.filter((j) => j.id === id)[0];
  const oculto = quien(g.escondido);
  const titulo = fin
    ? (g.encontrado ? '¡Pillado!' : '¡No le han visto!')
    : ahora && ahora.sale !== 'escondido' ? ahora.quienes.map((id) => quien(id)?.nombre).join(' y ') + ' mira…'
      : ahora ? (g.encontrado ? `${ahora.quienes.map((id) => quien(id)?.nombre).join(' y ')} mira…` : '¿Dónde estaba?') : '¿Dónde está?';

  return (
    <div class={`es-revelado${fin ? ' es-fin' : ''}`}>
      <h1 key={titulo}>{titulo}</h1>
      <Plaza clase="es-grande" casilla={(i) => {
        const k = g.pasos.map((p) => p.sitio).indexOf(i);
        const p = g.pasos[k];
        const abierto = k >= 0 && k < abiertos;
        const tiembla = !!p && p === ahora && !abierto;
        /* Quién mira aquí se ve desde que le toca. */
        const mirado = !!p && m >= 2 * k + 1;
        return (
          <div class={`es-casilla${tiembla ? ' es-tiembla' : ''}${p && p === ahora ? ' es-foco' : ''}`} key={i}>
            <div class="es-cuerpo"><Sitio i={i} abierto={abierto} /></div>
            {abierto && (p!.sale === 'escondido'
              ? <img class="es-sale" src={oculto?.imagen} alt="" />
              : <Sorpresa que={p!.sale} />)}
            {abierto && p!.sale === 'escondido' && <b class="es-nombre">{oculto?.nombre}</b>}
            {mirado && (
              <span class="es-quien">
                {p!.quienes.map((id) => <img key={id} src={quien(id)?.imagen} alt="" />)}
              </span>
            )}
          </div>
        );
      }} />
    </div>
  );
}

export const juego: Juego<Reto, Jugada> = { ...escondite, sinTerminar: 'Al azar', Movil, Pantalla, Demo, Revelado };
