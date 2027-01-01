/*
 * Solo para los guiones de navegador: con `party-ensayo` = {"semilla":7,"ritmo":3} en localStorage,
 * el tablero sale siempre igual y se anima más deprisa. Sin eso, nada cambia.
 */
function leido(): { semilla?: number; ritmo?: number } {
  try { return JSON.parse(localStorage.getItem('party-ensayo') || '{}') || {}; } catch { return {}; }
}
const { semilla, ritmo } = leido();

export const RITMO = ritmo && ritmo > 0 ? ritmo : 1;
let s = semilla ?? 0;
export const azar: () => number = s > 0 ? () => (s = (s * 48271) % 2147483647) / 2147483647 : Math.random;
