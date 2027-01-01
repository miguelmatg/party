/** Lo que se elige en el creador. Los valores salen de las listas de modelo.ts. */
export interface Rasgos {
  piel: number; colorPelo: number; colorRopa: number;
  ojos: string; nariz: string; boca: string; barba: string; pelo: string; gorro: string; ropa: string; extra: string;
}

/** Uno de los hechos (sus imágenes ya están publicadas) o uno propio, con sus imágenes en data URI WebP. */
export type Personaje =
  | { tipo: 'hecho'; nombre: string }
  | { tipo: 'propio'; rasgos: Rasgos; quieto: string; salto: string };
