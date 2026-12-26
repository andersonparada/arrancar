import type { LimiteDeIntentos } from '../aplicacion/puertos/limite-de-intentos.js';

interface Opciones {
  /** Fallos que se toleran dentro de la ventana; el siguiente intento ya se rechaza. */
  maximo: number;
  ventanaEnSegundos: number;
  /**
   * Sin ella, al llegar al máximo la clave espera hasta que salga de la ventana el fallo más viejo (bloqueo). Con ella
   * espera poco desde el último intento: el doble con cada fallo más, hasta el tope.
   */
  esperaCreciente?: { inicialEnSegundos: number; topeEnSegundos: number };
  /** Claves que se guardan a la vez: quien inventa claves no puede llenar la memoria. */
  maximoDeClaves?: number;
  ahora?: () => number;
}

const MAXIMO_DE_CLAVES = 10_000;
/** Al llenarse se suelta un décimo de una vez, para no ordenar las claves en cada intento. */
const PARTE_QUE_QUEDA_AL_PODAR = 0.9;

/**
 * Límite en la memoria del proceso (la app corre en un solo proceso): al llegar al máximo de fallos, la clave espera
 * (ver `esperaCreciente`). Un reinicio del servidor lo borra.
 */
export class LimiteDeIntentosEnMemoria implements LimiteDeIntentos {
  private readonly fallos = new Map<string, number[]>();
  private readonly ahora: () => number;

  constructor(private readonly opciones: Opciones) {
    this.ahora = opciones.ahora ?? Date.now;
  }

  async segundosDeEspera(clave: string): Promise<number | null> {
    return this.espera(clave);
  }

  /** Síncrono por dentro a propósito: revisar y anotar no puede dejar pasar a otra solicitud en medio. */
  async reservar(clave: string): Promise<number | null> {
    const espera = this.espera(clave);
    if (espera === null) this.anotar(clave);
    return espera;
  }

  async liberar(clave: string): Promise<void> {
    const vigentes = this.vigentes(clave);
    if (vigentes.length === 0) return;
    if (vigentes.length === 1) this.fallos.delete(clave);
    else this.fallos.set(clave, vigentes.slice(0, -1));
  }

  async registrarFallo(clave: string): Promise<void> {
    this.anotar(clave);
  }

  async limpiar(clave: string): Promise<void> {
    this.fallos.delete(clave);
  }

  private espera(clave: string): number | null {
    const vigentes = this.vigentes(clave);
    if (vigentes.length < this.opciones.maximo) return null;
    const faltan = Math.ceil((this.liberaEn(vigentes) - this.ahora()) / 1000);
    return faltan > 0 ? faltan : null;
  }

  private liberaEn(vigentes: number[]): number {
    const { maximo, ventanaEnSegundos, esperaCreciente } = this.opciones;
    if (!esperaCreciente) return vigentes[0]! + ventanaEnSegundos * 1000;
    const { inicialEnSegundos, topeEnSegundos } = esperaCreciente;
    const espera = Math.min(inicialEnSegundos * 2 ** (vigentes.length - maximo), topeEnSegundos);
    return vigentes.at(-1)! + espera * 1000;
  }

  private anotar(clave: string): void {
    const maximoDeClaves = this.opciones.maximoDeClaves ?? MAXIMO_DE_CLAVES;
    if (!this.fallos.has(clave) && this.fallos.size >= maximoDeClaves) this.podar(maximoDeClaves);
    this.fallos.set(clave, [...this.vigentes(clave), this.ahora()]);
  }

  /** Primero las vencidas; si no basta, las de menos fallos (las más atacadas se quedan). */
  private podar(maximoDeClaves: number): void {
    for (const clave of [...this.fallos.keys()]) this.vigentes(clave);
    const sobran = this.fallos.size - Math.floor(maximoDeClaves * PARTE_QUE_QUEDA_AL_PODAR);
    if (sobran <= 0) return;
    const porFallos = [...this.fallos].sort(([, a], [, b]) => a.length - b.length);
    for (const [clave] of porFallos.slice(0, sobran)) this.fallos.delete(clave);
  }

  /** Los fallos que aún cuentan; las claves sin fallos se sueltan para que el mapa no crezca. */
  private vigentes(clave: string): number[] {
    const desde = this.ahora() - this.opciones.ventanaEnSegundos * 1000;
    const vigentes = (this.fallos.get(clave) ?? []).filter((momento) => momento > desde);
    if (vigentes.length === 0) this.fallos.delete(clave);
    else this.fallos.set(clave, vigentes);
    return vigentes;
  }
}
