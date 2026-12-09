import type { TercerosVisibles } from '../aplicacion/puertos/terceros-visibles.js';

/** Terceros conocidos en memoria. */
export class TercerosEnMemoria implements TercerosVisibles {
  constructor(private readonly conocidos: readonly string[] = []) {}

  async existe(terceroId: string): Promise<boolean> {
    return this.conocidos.includes(terceroId);
  }
}
