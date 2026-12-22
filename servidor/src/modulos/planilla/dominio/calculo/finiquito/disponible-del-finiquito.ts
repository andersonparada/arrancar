import { quedaFueraDeLosDescuentos } from '../bases.js';
import { sumaDeLineas } from '../lineas.js';
import type { LineaCalculada } from '../salida.js';

/** De dónde sale lo que se puede descontar en el finiquito: lo salarial, el aguinaldo y Bono 14, y la indemnización. */
export type Fuente = 'salarial' | 'anual' | 'indemnizacion';
export type Disponible = Record<Fuente, number>;

export const TODAS_LAS_FUENTES: readonly Fuente[] = ['salarial', 'anual', 'indemnizacion'];

const fuenteDe = (linea: LineaCalculada): Fuente => {
  if (linea.naturaleza === 'aguinaldo' || linea.naturaleza === 'bono_14') return 'anual';
  return linea.naturaleza === 'indemnizacion' ? 'indemnizacion' : 'salarial';
};

/** Lo devengado en cada fuente, antes de descontar nada; sin el par de la condonación ni el reintegro. */
export function disponibleDe(lineas: readonly LineaCalculada[]): Disponible {
  const ingresos = lineas.filter((linea) => linea.tipo === 'ingreso' && !quedaFueraDeLosDescuentos(linea));
  const de = (fuente: Fuente) => sumaDeLineas(ingresos, (linea) => fuenteDe(linea) === fuente);
  return { salarial: de('salarial'), anual: de('anual'), indemnizacion: de('indemnizacion') };
}

/** Lo que se puede descontar de las fuentes que el descuento alcanza. */
export const topeEn = (disponible: Disponible, fuentes: readonly Fuente[]): number =>
  fuentes.reduce((suma, fuente) => suma + disponible[fuente], 0);

/** Cuánto salió de cada fuente. */
export type Repartido = Record<Fuente, number>;

/** Descuenta `monto` de las fuentes, en su orden, y deja el resto; devuelve lo que tomó de cada una. */
export function repartirDe(disponible: Disponible, monto: number, fuentes: readonly Fuente[]): Repartido {
  const tomado: Repartido = { salarial: 0, anual: 0, indemnizacion: 0 };
  let falta = monto;
  for (const fuente of fuentes) {
    const toma = Math.min(falta, disponible[fuente]);
    disponible[fuente] -= toma;
    tomado[fuente] += toma;
    falta -= toma;
  }
  return tomado;
}

/** Descuenta `monto` de las fuentes, en su orden, y deja el resto; devuelve lo que alcanzó a tomar. */
export function tomarDe(disponible: Disponible, monto: number, fuentes: readonly Fuente[]): number {
  const tomado = repartirDe(disponible, monto, fuentes);
  return tomado.salarial + tomado.anual + tomado.indemnizacion;
}
