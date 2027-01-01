export type Estado =
  | 'conectando' | 'conectado' | 'sin-anfitrion' | 'sin-paso' | 'sin-servidor' | 'fuera' | 'expulsado'
  | 'lista' | 'ocupada' | 'error' | 'esperando';
export interface Tiempos { latido: number; sinLatido: number; ocupada: number; avisar: number; abrir: number; maxEspera: number }
export interface Cliente { id: string; hola: any; destino?: string }
export type Transporte = (id: string | null) => any;

export interface Anfitrion {
  clientes(): Cliente[];
  enviar(id: string, m: unknown): void;
  aTodos(m: unknown): void;
  expulsar(id: string): void;
  conectarA(destino: string): void;
  soltar(destino: string): void;
  despedir(): void;
  cerrar(): void;
}
export interface Invitado {
  enviar(m: unknown): void;
  conectado(): boolean;
  presentarse(): void;
  cerrar(): void;
}
export interface Dispositivo { enviar(m: unknown): void; conectado(): boolean; cerrar(): void }

declare const Sala: {
  LETRAS: string;
  LARGO: number;
  TIEMPOS: Tiempos;
  ayuda(estado: string): { titulo: string; pasos: string[] } | null;
  ayudaHtml(estado: string): string;
  nuevoCodigo(): string;
  limpiarCodigo(v: unknown): string;
  codigoDeUrl(texto: string, param: string): string;
  anfitrion(o: {
    id: string; transporte?: Transporte; tiempos?: Partial<Tiempos>;
    alHola?(c: Cliente, hola: any): void;
    alMensaje?(c: Cliente, m: any): void;
    alSalir?(c: Cliente): void;
    alEstado?(estado: Estado, n?: unknown): void;
  }): Anfitrion;
  invitado(o: {
    destino: string; id: string; hola?(): object; transporte?: Transporte; tiempos?: Partial<Tiempos>;
    alMensaje?(m: any): void;
    alEstado?(estado: Estado, motivo?: string): void;
  }): Invitado;
  pantalla(o: {
    id: string; idDispositivo: string; hola?(): object; transporte?: Transporte; tiempos?: Partial<Tiempos>;
    alMensaje?(m: any): void;
    alEstado?(estado: Estado, motivo?: unknown): void;
  }): Dispositivo;
};
export default Sala;
export declare const PREFIJO: string;
