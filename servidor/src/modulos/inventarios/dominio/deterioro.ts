import { DeterioroMayorQueElValor, ReversionMayorQueLaEstimacion } from './errores-de-deterioro.js';
import { DocumentoInvalido } from './errores-de-kardex.js';

export const CLASES_DE_DETERIORO = ['deterioro', 'reversion'] as const;
export type ClaseDeDeterioro = (typeof CLASES_DE_DETERIORO)[number];

export const ESTADOS_DE_DETERIORO = ['vigente', 'anulado'] as const;
export type EstadoDeDeterioro = (typeof ESTADOS_DE_DETERIORO)[number];

/** Cantidad × VNR: 4 decimales por 6 decimales son 10; se redondea al centavo «mitad hacia arriba». */
const ESCALA_A_CENTAVOS = 100_000_000n;

/** Lo que vale lo evaluado a su valor neto realizable, en centavos. */
export function valorNetoRealizable(cantidadEnDiezmilesimas: bigint, vnrEnMillonesimas: bigint): bigint {
  return (cantidadEnDiezmilesimas * vnrEnMillonesimas + ESCALA_A_CENTAVOS / 2n) / ESCALA_A_CENTAVOS;
}

/** Lo que el kardex y el cálculo dicen de un artículo a una fecha (centavos, diezmilésimas y millonésimas). */
export interface BaseDelDeterioro {
  valorDelKardexCentavos: bigint;
  estimacionVigenteCentavos: bigint;
  cantidadEvaluada: bigint;
  vnrUnitarioEnMillonesimas: bigint;
}

export interface PropuestaDeDeterioro {
  clase: ClaseDeDeterioro;
  montoCentavos: bigint;
}

/**
 * Lo que propone §6.12: la estimación debería quedar en `max(0, valor del kardex − cantidad × VNR)`; la diferencia con la
 * estimación vigente es un deterioro (si falta estimar) o una reversión (si sobra).
 * @throws DocumentoInvalido si la estimación ya es la que corresponde.
 */
export function proponerDeterioro(base: BaseDelDeterioro): PropuestaDeDeterioro {
  const neto = valorNetoRealizable(base.cantidadEvaluada, base.vnrUnitarioEnMillonesimas);
  const necesaria = base.valorDelKardexCentavos > neto ? base.valorDelKardexCentavos - neto : 0n;
  const diferencia = necesaria - base.estimacionVigenteCentavos;
  if (diferencia === 0n) {
    throw new DocumentoInvalido('La estimación vigente ya es la que corresponde: no hay nada que registrar.');
  }
  return diferencia > 0n
    ? { clase: 'deterioro', montoCentavos: diferencia }
    : { clase: 'reversion', montoCentavos: -diferencia };
}

/** La estimación vigente que quedaría tras sumar (deterioro) o restar (reversión) el monto. */
export const estimacionTras = (clase: ClaseDeDeterioro, monto: bigint, estimacion: bigint): bigint =>
  clase === 'deterioro' ? estimacion + monto : estimacion - monto;

interface LimitesDeLaEstimacion {
  /** La estimación que quedaría. */
  resultante: bigint;
  valorDelKardexCentavos: bigint;
  estimacionVigenteCentavos: bigint;
}

/**
 * La estimación resultante debe estar entre 0 y el valor del artículo en el kardex a la fecha (§5.20).
 * @throws DeterioroMayorQueElValor, ReversionMayorQueLaEstimacion.
 */
export function exigirEstimacionValida(limites: LimitesDeLaEstimacion): void {
  if (limites.resultante < 0n) throw new ReversionMayorQueLaEstimacion(limites.estimacionVigenteCentavos);
  if (limites.resultante > limites.valorDelKardexCentavos) {
    throw new DeterioroMayorQueElValor(limites.valorDelKardexCentavos);
  }
}

/** Si la fecha (`aaaa-mm-dd`) es el último día de su mes. */
export function esUltimoDiaDelMes(fecha: string): boolean {
  const dia = new Date(`${fecha}T00:00:00Z`);
  const siguiente = new Date(dia.getTime() + 86_400_000);
  return siguiente.getUTCMonth() !== dia.getUTCMonth();
}
