/* El público de papel: monigotes recortados en dos filas. Lo usan «Penaltis» y «La soga». */
import './gradas.css';

const O = '#17324d';
const COLORES = ['#f0476b', '#ffcf3f', '#2f6fed', '#fff8e6', '#8b4fd0', '#e2572b'];
const PIELES = ['#ffd9b3', '#e8ac7e', '#b87a52'];

/** Quien lo usa coloca el hueco con `clase` y anima `.gradas-fila` si quiere. */
export function Gradas({ clase }: { clase: string }) {
  return (
    <div class={`gradas ${clase}`} aria-hidden="true">
      {[0, 1].map((fila) => (
        <svg key={fila} class={`gradas-fila gradas-fila${fila}`} viewBox="0 0 900 90" preserveAspectRatio="xMidYMax slice">
          <g stroke={O} stroke-width="4" stroke-linejoin="round">
            {Array.from({ length: 19 }, (_, i) => {
              const x = i * 50 + fila * 24, y = ((i * 7 + fila * 3) % 5) * 4;
              return (
                <g key={i} transform={`translate(${x} ${y})`}>
                  {(i + fila) % 4 === 0 && <path d="M8 40L-6 12M40 40l14-28" fill="none" stroke-width="8" stroke-linecap="round" />}
                  <path d="M0 90V60q0-22 24-22t24 22v30z" fill={COLORES[(i * 5 + fila * 2) % 6]} />
                  <circle cx="24" cy="26" r="17" fill={PIELES[(i + fila) % 3]} />
                  {(i * 3 + fila) % 5 === 0 && <path d="M6 18l18-24 18 24z" fill={COLORES[(i + 1) % 6]} />}
                </g>
              );
            })}
          </g>
        </svg>
      ))}
    </div>
  );
}
