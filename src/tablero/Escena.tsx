/* El tablero en la pantalla grande, en `tirada` y `mueve`: el mapa, el marcador y los gestos de cada paso. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { PASO, Vista, type Calidad, type EnMapa } from './Vista.ts';
import { PUEBLO } from './pueblo.ts';
import { sonar } from '../sonido/sonido.ts';
import { saltos, veces } from '../sonido/guion.ts';
import type { Paso, Sorpresa } from './tipos.ts';
import type { Jugador, Partida } from '../partida/tipos.ts';
import { imagenDe } from '../personaje/hechos.ts';
import { Confeti } from '../feria.tsx';
import { RITMO } from './ensayo.ts';
import './escena.css';

/** La calidad del mapa en la tele. Cambiar aquí tras medir en los aparatos. */
export const CALIDAD_MAPA: Calidad = 'media';

const enMapa = (j: Jugador) => imagenDe(j.personaje, 'quieto');

/** Descarga el mapa y los personajes antes de que hagan falta. */
export const precargarMapa = (jugadores: Jugador[]) => Vista.cargar(CALIDAD_MAPA, jugadores.map(enMapa));

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms / RITMO));

export function Cara({ j }: { j: Jugador }) {
  return <span class="cara-t"><img src={imagenDe(j.personaje, 'quieto')} alt="" /></span>;
}

/* Lo que se ve tras aplicar los primeros `hecho` pasos: se deshacen desde el final los que faltan. */
function mostrado(p: Partida, hecho: number, copaAntes: number | null) {
  const tab = p.tab!;
  const faltan = tab.pasos.slice(hecho);
  const monedas: Record<string, number> = {}, copas: Record<string, number> = {}, casillas: Record<string, number> = {};
  for (const j of p.jugadores) {
    const f = tab.fichas[j.id];
    monedas[j.id] = j.puntos;
    copas[j.id] = f ? f.copas : 0;
    casillas[j.id] = f ? f.casilla : 0;
  }
  for (let i = faltan.length - 1; i >= 0; i--) {
    const x = faltan[i]!;
    if (x.t === 'anda') casillas[x.id] = x.de;
    /* Si uno de los dos se ha ido, el otro se queda donde está. */
    else if (x.t === 'cambio') {
      if (tab.fichas[x.a] && tab.fichas[x.b]) [casillas[x.a], casillas[x.b]] = [casillas[x.b]!, casillas[x.a]!];
    }
    else if (x.t === 'monedas') monedas[x.id] = Math.max(0, monedas[x.id]! - x.n);
    else if (x.t === 'copa') copas[x.id] = copas[x.id]! - 1;
  }
  /* La copa: donde la dejó la última mudanza animada; si no, donde se compra o donde estaba. */
  let copa = tab.copa;
  if (faltan.some((x) => x.t === 'mudanza')) {
    const ida = tab.pasos.slice(0, hecho).reverse().find((x): x is Extract<Paso, { t: 'mudanza' }> => x.t === 'mudanza');
    const compra = faltan.find((x): x is Extract<Paso, { t: 'copa' }> => x.t === 'copa');
    copa = ida?.a ?? compra?.casilla ?? copaAntes ?? tab.copa;
  }
  return { monedas, copas, casillas, copa };
}

/* Los puntos de cada cara del dado, en una rejilla de 3×3. */
const CARAS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

function Dados({ a, b }: { a: number; b: number }) {
  const [cara, setCara] = useState<[number, number] | null>([3, 5]);
  useEffect(() => {
    let n = 0;
    const t = window.setInterval(() => {
      n++;
      setCara([1 + ((n * 5 + 2) % 6), 1 + ((n * 7 + 4) % 6)]);
    }, 110);
    const fin = window.setTimeout(() => { clearInterval(t); setCara(null); }, 900);
    return () => { clearInterval(t); clearTimeout(fin); };
  }, []);
  return (
    <div class="centrado arriba">
      <div class={`dados${cara ? ' rueda' : ''}`}>
        {[a, b].map((n, i) => (
          <div key={i} class="dado">{CARAS[(cara ? cara[i]! : n) - 1]!.map((k) => <i key={k} class={`c${k}`} />)}</div>
        ))}
      </div>
      <b class={`suma-dados${cara ? ' tapada' : ''}`}>{a + b}</b>
    </div>
  );
}

const SORPRESAS: [Sorpresa, string][] = [['robar', 'Robo'], ['lluvia', '¡Lluvia!'], ['copa', 'La copa vuela'], ['cambio', 'Cambio']];

function Ruleta({ cual }: { cual: Sorpresa }) {
  const meta = SORPRESAS.findIndex(([s]) => s === cual);
  const [n, setN] = useState(0);
  useEffect(() => {
    /* Dos vueltas y frenando hasta la que toca. */
    const total = SORPRESAS.length * 2 + meta;
    const esperas: number[] = [];
    let t = 0;
    for (let i = 1; i <= total; i++) {
      t += 45 + (120 * i * i) / (total * total);
      esperas.push(window.setTimeout(() => setN(i), t));
    }
    return () => esperas.forEach(clearTimeout);
  }, []);
  const parada = n === SORPRESAS.length * 2 + meta;
  useEffect(() => sonar('ruleta'), []);
  useEffect(() => { if (parada) sonar('sorpresa'); }, [parada]);
  return (
    <div class="centrado">
      <div class="cartelon">
        <h2>¡Sorpresa!</h2>
        <div class="ruleta">
          {SORPRESAS.map(([s, texto], i) => (
            <div key={s} class={`opcion${n % SORPRESAS.length === i ? (parada ? ' sale' : ' pasa') : ''}`}><span class={`ico s-${s}`} /><small>{texto}</small></div>
          ))}
        </div>
      </div>
    </div>
  );
}

const nombres = (p: Partida, ids: string[]) => ids.map((id) => p.jugadores.find((j) => j.id === id)).filter(Boolean) as Jugador[];

/** Los de un equipo, en columna o fila, con cuántos les han votado. */
export function Equipo({ p, lado, votos, marca }: { p: Partida; lado: 0 | 1; votos?: boolean; marca?: ComponentChildren }) {
  const b = p.tab!.batalla!;
  const n = Object.keys(b.votos).filter((id) => b.votos[id] === lado).length;
  return (
    <div class={`equipo e${lado}`}>
      {nombres(p, b.equipos[lado]).map((j) => (
        <div key={j.id} class="del-equipo"><Cara j={j} /><b>{j.nombre}</b></div>
      ))}
      {votos && <small class="votos">{n === 1 ? '1 voto' : `${n} votos`}</small>}
      {marca}
    </div>
  );
}

export function CartelBatalla({ p }: { p: Partida }) {
  if (!p.tab?.batalla) return null;
  return (
    <div class="centrado velo">
      <div class="cartelon batalla">
        <h2>¡Batalla!</h2>
        <div class="versus"><Equipo p={p} lado={0} /><i>VS</i><Equipo p={p} lado={1} /></div>
        <p>Gana +10 · pierde −5</p>
      </div>
    </div>
  );
}

type Gesto =
  | { t: 'dados'; a: number; b: number }
  | { t: 'monedas'; cuales: { id: string; n: number; x: number; y: number }[] }
  | { t: 'copa'; id: string }
  | { t: 'sorpresa'; cual: Sorpresa }
  | { t: 'aviso'; texto: string }
  | { t: 'batalla' }
  | { t: 'numero'; numeros: number[] };

function Overlay({ p, g }: { p: Partida; g: Gesto }) {
  switch (g.t) {
    case 'dados': return <Dados a={g.a} b={g.b} />;
    case 'sorpresa': return <Ruleta cual={g.cual} />;
    case 'batalla': return <CartelBatalla p={p} />;
    case 'aviso': return <div class="centrado alto"><b class="aviso-t">{g.texto}</b></div>;
    case 'numero':
      return <div class="centrado">{g.numeros.map((n, i) => <b key={i} class="bola">{n}</b>)}</div>;
    case 'monedas':
      return (
        <>
          {g.cuales.map((m) => (
            <div key={m.id} class="en-punto-m" style={{ left: `${m.x}px`, top: `${m.y}px` }}>
              <b class={m.n < 0 ? 'menos' : 'mas'}><span class="ico moneda" />{m.n < 0 ? `−${-m.n}` : `+${m.n}`}</b>
            </div>
          ))}
        </>
      );
    case 'copa': {
      const j = p.jugadores.find((x) => x.id === g.id);
      return (
        <div class="centrado">
          <Confeti piezas={32} />
          <div class="cartelon gran-copa"><span class="ico trofeo-g" /><h2>¡Copa para {j?.nombre}!</h2></div>
        </div>
      );
    }
  }
}

type Marcados = Record<string, number[]>;

interface PropsMarcador { p: Partida; ver: ReturnType<typeof mostrado>; turno: string | undefined; marcados: Marcados }

function Marcador({ p, ver, turno, marcados }: PropsMarcador) {
  const tab = p.tab!;
  const orden = nombres(p, tab.orden).concat(p.jugadores.filter((j) => tab.orden.indexOf(j.id) < 0));
  return (
    <div class={`tanteo${orden.length > 6 ? ' muchos' : ''}${orden.length > 8 ? ' llenos' : ''}`}>
      <p>Ronda {tab.ronda} · a {tab.meta} {tab.meta === 1 ? 'copa' : 'copas'}</p>
      <ul>
        {orden.map((j) => (
          <li key={j.id} class={`${j.id === turno ? 'tira' : ''}${j.conectado ? '' : ' fuera'}`}>
            <Cara j={j} />
            <div class="datos">
              <b>{j.nombre}</b>
              <div class="cifras">
                <span class="cuantas"><span class="ico copa-i" />{ver.copas[j.id]}</span>
                <span class="cuantas"><span class="ico moneda" /><em key={ver.monedas[j.id]}>{ver.monedas[j.id]}</em></span>
              </div>
              <span class="puntitos" aria-hidden="true">
                {tab.fichas[j.id]?.carton.numeros.map((n) => <i key={n} class={marcados[j.id]!.indexOf(n) >= 0 ? 'si' : ''} />)}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface Props {
  p: Partida;
  finMueve(tirada: number): void;
  /** Mientras se celebra una copa: los anuncios esperan. */
  celebrando(si: boolean): void;
}

export function Escena({ p, finMueve, celebrando }: Props) {
  const tab = p.tab!;
  const mueve = p.fase === 'mueve';
  const raiz = useRef<HTMLDivElement>(null);
  const vista = useRef<Vista | null>(null);
  const [lista, setLista] = useState(false);
  const [paso, setPaso] = useState({ tirada: tab.tirada, hecho: 0 });
  const [gesto, setGesto] = useState<Gesto | null>(null);
  const copaAntes = useRef<number | null>(null);
  const hecho = !mueve ? tab.pasos.length : paso.tirada === tab.tirada ? paso.hecho : 0;
  const ver = mostrado(p, hecho, copaAntes.current);
  /* Lo que sale en esta tirada no se marca hasta que acaba de moverse. */
  const antes = useRef<Marcados | null>(null);
  const andando = hecho < tab.pasos.length;
  const marcados: Marcados = {};
  for (const id of Object.keys(tab.fichas)) {
    const c = tab.fichas[id]!.carton;
    marcados[id] = andando ? antes.current?.[id] ?? c.marcados.filter((n) => tab.ultimo.indexOf(n) < 0) : c.marcados;
  }
  if (!andando) {
    copaAntes.current = tab.copa;
    antes.current = marcados;
  }
  const anda = mueve ? tab.pasos.find((x): x is Extract<Paso, { t: 'anda' }> => x.t === 'anda') : undefined;
  const turno = anda ? anda.id : tab.orden[tab.turnoDe];
  const quien = p.jugadores.find((j) => j.id === turno);

  const enElMapa = (): EnMapa[] => p.jugadores.filter((j) => tab.fichas[j.id]).map((j) => ({ id: j.id, img: enMapa(j), casilla: ver.casillas[j.id]! }));
  const ultimas = useRef(enElMapa);
  ultimas.current = enElMapa;

  useEffect(() => {
    let vivo = true, reloj = 0;
    const alCambiar = () => vista.current?.medir();
    const montar = () => precargarMapa(p.jugadores).then(() => {
      if (!vivo) return;
      vista.current = new Vista(raiz.current!, CALIDAD_MAPA, ultimas.current());
      setLista(true);
    }, () => { if (vivo) reloj = window.setTimeout(montar, 3000); });
    montar();
    window.addEventListener('resize', alCambiar);
    return () => {
      vivo = false;
      clearTimeout(reloj);
      window.removeEventListener('resize', alCambiar);
      vista.current?.cortar();
      vista.current = null;
    };
  }, []);

  useEffect(() => {
    const v = vista.current;
    if (!v) return;
    v.poner(enElMapa());
    v.numeros(tab.numeros);
    v.copa(ver.copa);
    v.senalar(turno ?? '');
  });

  /* tirada: el mapa entero un momento y luego cerca de quien tira. */
  useEffect(() => {
    const v = vista.current;
    if (!v || mueve) return;
    setGesto(null);
    void v.alejar();
    const t = window.setTimeout(() => void v.acercar(turno ?? ''), 2500);
    return () => clearTimeout(t);
  }, [lista, mueve, turno, tab.tirada, tab.ronda]);

  useEffect(() => { if (!mueve && quien) sonar('turno'); }, [mueve, turno, tab.tirada]);

  /* mueve: los pasos, en orden, y al final se avisa. */
  useEffect(() => {
    const v = vista.current;
    /* Recargada mientras se anunciaba un bingo: la pantalla sigue cuando acabe el anuncio. */
    if (!v || !mueve || tab.bingo?.tirada === tab.tirada) return;
    let viva = true;
    const { pasos, tirada, ultimo } = tab;
    const marcar = (n: number) => setPaso({ tirada, hecho: n });
    /* Lo que suena más tarde: si se corta la tirada, ya no suena. */
    const relojes: number[] = [];
    const luego = (ms: number, f: () => void) => relojes.push(window.setTimeout(f, ms / RITMO));
    const enseñar = async (g: Gesto, ms: number) => {
      if (!viva) return;
      setGesto(g);
      await esperar(ms);
      if (viva) setGesto(null);
    };
    (async () => {
      /* Andar después de caer es un Avanza o un Retrocede. */
      let caido = false;
      for (let i = 0; i < pasos.length && viva; i++) {
        /* Con la pestaña oculta no se anima nada. */
        if (document.hidden) break;
        const x = pasos[i]!;
        switch (x.t) {
          case 'dados':
            if (turno) void v.acercar(turno, 600);
            sonar('dados');
            await enseñar(x, 1800);
            break;
          case 'anda':
            if (caido) await enseñar({ t: 'aviso', texto: x.n > 0 ? `¡Avanza ${x.n}!` : `¡Retrocede ${-x.n}!` }, 900);
            caido = false;
            await v.acercar(x.id, 400);
            if (viva) {
              /* Un sonido al aterrizar cada salto. */
              const anda = v.avanzar(x.id, x.n);
              saltos(x.de, x.n, PUEBLO.length).forEach((s, k) => luego(PASO * (k + 1), () => sonar(s.efecto, { tono: s.tono })));
              await anda;
            }
            break;
          case 'cae':
            caido = true;
            await esperar(250);
            break;
          case 'monedas': {
            /* Las seguidas (lluvia, robo) salen a la vez. */
            const juntas = [x];
            for (let s = pasos[i + 1]; s?.t === 'monedas' && juntas.map((m) => m.id).indexOf(s.id) < 0; s = pasos[i + 1]) {
              juntas.push(s);
              i++;
            }
            if (juntas.length > 1) await v.alejar(700);
            if (!viva) return;
            marcar(i + 1);
            if (juntas.some((m) => m.n < 0)) sonar('pierde');
            for (let k = 0, n = veces(Math.max(0, ...juntas.map((m) => m.n))); k < n; k++) luego(k * 120, () => sonar('gana', { tono: 1 + k * 0.06 }));
            /* Lo mismo para muchos (lluvia) se dice una vez: uno por cabeza se taparían. */
            if (juntas.length > 2 && juntas.every((m) => m.n === x.n)) await enseñar({ t: 'aviso', texto: `¡+${x.n} para todos!` }, 1300);
            else {
              /* De quien se ha ido no hay dónde enseñarlas. */
              const cuales = juntas.map((m) => ({ id: m.id, n: m.n, donde: v.punto(m.id) })).filter((m) => m.donde).map((m) => ({ id: m.id, n: m.n, ...m.donde! }));
              if (cuales.length) await enseñar({ t: 'monedas', cuales }, 1100);
            }
            break;
          }
          case 'copa':
            celebrando(true);
            sonar('copa');
            await enseñar({ t: 'copa', id: x.id }, 1800);
            if (viva) celebrando(false);
            break;
          case 'mudanza':
            /* Ya en su sitio nuevo: la cámara va a verla. */
            marcar(i + 1);
            v.copa(x.a);
            sonar('mudanza');
            setGesto({ t: 'aviso', texto: 'La copa se muda' });
            await v.irA(x.a);
            await esperar(900);
            if (viva) setGesto(null);
            break;
          case 'sorpresa':
            await enseñar({ t: 'sorpresa', cual: x.cual }, 1800);
            break;
          case 'cambio':
            await v.alejar(700);
            if (viva) sonar('cambio');
            if (viva) await v.cambiar(x.a, x.b);
            /* Ya cambiados: si llega algo ahora, las fichas no vuelven atrás. */
            if (viva) marcar(i + 1);
            await esperar(300);
            break;
          case 'batalla':
            sonar('batalla');
            await enseñar({ t: 'batalla' }, 2800);
            break;
        }
        if (viva) marcar(i + 1);
      }
      if (!viva) return;
      marcar(pasos.length);
      if (!document.hidden && ultimo.length && pasos[pasos.length - 1]?.t !== 'batalla') {
        sonar('numero');
        await enseñar({ t: 'numero', numeros: ultimo }, 1300);
      }
      /* El cartel de batalla se queda hasta que empieza la prueba. */
      if (viva) finMueve(tirada);
    })();
    return () => {
      viva = false;
      relojes.forEach(clearTimeout);
      v.cortar();
      setGesto(null);
      celebrando(false);
    };
  }, [lista, mueve, tab.tirada]);

  return (
    <div class="escena-tablero">
      <div class="tablero" ref={raiz} />
      {!mueve && quien && (
        <div key={`${quien.id}-${tab.tirada}`} class="tira-t"><Cara j={quien} /><h1>Tira {quien.nombre}</h1></div>
      )}
      <Marcador p={p} ver={ver} turno={turno} marcados={marcados} />
      {gesto && <Overlay p={p} g={gesto} />}
    </div>
  );
}
