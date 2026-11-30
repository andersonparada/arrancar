import type { LimiteDeIntentos } from '../aplicacion/puertos/limite-de-intentos.js';

interface Opciones {
  /** Fallos que se toleran dentro de la ventana; el siguiente intento ya se rechaza. */
  maximo: number;
  ventanaEnSegundos: number;
  ahora?: () => number;
}

/**
 * Límite en la memoria del proceso (la app corre en un solo proceso): al llegar al máximo de fallos, la clave espera
 * hasta que el fallo más viejo salga de la ventana. Un reinicio del servidor lo borra.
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
    if (espera === null) this.fallos.set(clave, [...this.vigentes(clave), this.ahora()]);
    return espera;
  }

  async liberar(clave: string): Promise<void> {
    const vigentes = this.vigentes(clave);
    if (vigentes.length === 0) return;
    if (vigentes.length === 1) this.fallos.delete(clave);
    else this.fallos.set(clave, vigentes.slice(0, -1));
  }

  async registrarFallo(clave: string): Promise<void> {
    this.fallos.set(clave, [...this.vigentes(clave), this.ahora()]);
  }

  async limpiar(clave: string): Promise<void> {
    this.fallos.delete(clave);
  }

  private espera(clave: string): number | null {
    const vigentes = this.vigentes(clave);
    if (vigentes.length < this.opciones.maximo) return null;
    const liberaEn = vigentes[0]! + this.opciones.ventanaEnSegundos * 1000;
    return Math.max(1, Math.ceil((liberaEn - this.ahora()) / 1000));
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
