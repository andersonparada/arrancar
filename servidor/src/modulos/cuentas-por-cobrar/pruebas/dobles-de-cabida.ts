import type { CabidaDeMovimientos } from '../aplicacion/puertos/puertos-de-castigos.js';

/** El día desde el que cabe lo que se rebaja; `null`: el saldo no se reabrió. */
export class CabidaEnMemoria implements CabidaDeMovimientos {
  reabiertoEl: string | null = null;

  async enElCargo(): Promise<string | null> {
    return this.reabiertoEl;
  }

  async enElCastigo(): Promise<string | null> {
    return null;
  }
}
