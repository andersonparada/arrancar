import type { NuevaCifra } from '../../dominio/cifras.js';
import type { BitacoraDeCifras, EntradaDeCifraAgregada } from '../puertos/bitacora-de-cifras.js';
import type { RepositorioDeVigencias } from '../puertos/repositorio-de-vigencias.js';

/** Repositorio en memoria: asigna la versión como la base (1 o la siguiente de la misma cifra y vigencia). */
export class CifrasEnMemoria<F extends { id: string; version: number }> implements RepositorioDeVigencias<F> {
  readonly filas: F[] = [];

  constructor(private readonly mismaCifra: (a: NuevaCifra<F>, b: F) => boolean) {}

  async listar(): Promise<F[]> {
    return [...this.filas];
  }

  async agregar(nueva: NuevaCifra<F>): Promise<F> {
    const hermanas = this.filas.filter((fila) => this.mismaCifra(nueva, fila));
    const version = Math.max(0, ...hermanas.map((fila) => fila.version)) + 1;
    const fila = { ...nueva, id: `fila-${this.filas.length + 1}`, version } as unknown as F;
    this.filas.push(fila);
    return fila;
  }
}

export class BitacoraDeCifrasEnMemoria implements BitacoraDeCifras {
  readonly entradas: EntradaDeCifraAgregada[] = [];

  async registrarAgregada(entrada: EntradaDeCifraAgregada): Promise<void> {
    this.entradas.push(entrada);
  }
}
