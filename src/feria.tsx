/* Los adornos de la feria: guirnaldas y viñeta de la pantalla grande, y confeti. */
import './feria.css';

const COLORES = ['#f0476b', '#ffcf3f', '#2f6fed', '#fff8e6', '#8b4fd0', '#e2572b'];

/* Seis banderines colgados de la cuerda, que es una curva de 500×90. */
function Guirnalda({ lado }: { lado: 'izq' | 'der' }) {
  return (
    <svg class={`guirnalda ${lado}`} viewBox="0 0 500 90">
      <path d="M0 6Q250 66 500 6" fill="none" stroke="#17324d" stroke-width="6" />
      {COLORES.map((color, i) => {
        const t = (i + 0.5) / 6;
        const y = (d: number) => 6 + 120 * (t + d) * (1 - t - d);
        return <path key={i} d={`M${500 * t - 27} ${y(-0.054)}L${500 * t + 27} ${y(0.054)}L${500 * t} ${y(0) + 44}Z`} fill={color} stroke="#17324d" stroke-width="5" stroke-linejoin="round" />;
      })}
    </svg>
  );
}

export function Feria() {
  return (
    <div class="feria" aria-hidden="true">
      <Guirnalda lado="izq" />
      <Guirnalda lado="der" />
    </div>
  );
}

/** Cae una sola vez; cada pieza sale de su sitio según su número. */
export function Confeti({ piezas = 24 }: { piezas?: number }) {
  return (
    <div class="confeti" aria-hidden="true">
      {Array.from({ length: piezas }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${((i + 0.5) * 100) / piezas}%`,
            background: COLORES[i % COLORES.length],
            animationDuration: `${2.2 + ((i * 3) % 9) / 10}s`,
            animationDelay: `${((i * 7) % 13) / 20}s`,
          }}
        />
      ))}
    </div>
  );
}
