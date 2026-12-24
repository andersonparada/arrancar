/** Comparaciones de la comprobación: en centavos y con tolerancia cero. */
import { aCentavos, deCentavos } from '../../modulos/core/compartido/dominio/centavos.js';

/** Acumula lo que no coincide, con su cifra. */
export class Diferencias {
  readonly lista: string[] = [];

  constructor(private readonly prefijo: string) {}

  /** Montos en centavos. */
  monto(que: string, obtenido: number, esperado: number): void {
    if (obtenido === esperado) return;
    this.lista.push(`${this.prefijo}: ${que}: hay ${deCentavos(obtenido)} y se esperaba ${deCentavos(esperado)}.`);
  }

  exigir(que: string, cumple: boolean): void {
    if (!cumple) this.lista.push(`${this.prefijo}: ${que}.`);
  }
}

export const sumar = (montos: readonly string[]): number =>
  montos.reduce((total, monto) => total + aCentavos(monto), 0);
