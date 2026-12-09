import { basesDe } from './calculo/bases.js';
import type { BasesDelRecibo, LineaCalculada } from './calculo/salida.js';
import { totalesDe, type TotalesDelRecibo } from './calculo/totales.js';
import { AjusteDeLineaInvalido, LineaNoEncontrada } from './errores-de-planilla.js';
import { LARGO_DEL_MOTIVO, motivoValido } from './motivos-de-planilla.js';

/** Una línea guardada de un recibo: la calculada con su identificador y, si se ajustó, el motivo. */
export interface LineaGuardada extends LineaCalculada {
  id: string;
  motivoDeAjuste: string | null;
}

/** El nuevo monto (centavos) de una línea y por qué se cambia. */
export interface AjusteDeLinea {
  lineaId: string;
  monto: number;
  motivo: string;
}

/** El recibo después de un ajuste: sus líneas, bases y totales recalculados con lo que quedó. */
export interface ReciboAjustado {
  lineas: LineaGuardada[];
  totales: TotalesDelRecibo;
  bases: BasesDelRecibo;
  /** La línea como quedó. */
  ajustada: LineaGuardada;
}

function exigirAjusteValido({ monto, motivo }: AjusteDeLinea): string {
  const limpio = motivoValido(motivo);
  if (limpio === null) {
    const { minimo, maximo } = LARGO_DEL_MOTIVO;
    throw new AjusteDeLineaInvalido(`Escriba el motivo del ajuste (de ${minimo} a ${maximo} caracteres).`);
  }
  if (!Number.isSafeInteger(monto) || monto < 0) {
    throw new AjusteDeLineaInvalido('El monto del ajuste son centavos enteros, no negativos.');
  }
  return limpio;
}

/**
 * Cambia el monto de una línea del recibo con un motivo (origen `ajuste_manual`) y recalcula las bases y los totales con
 * lo que queda. No recalcula las líneas que dependen de ella (cuotas, porcentajes): el ajuste es un acto manual y la
 * planilla vuelve a poner a quien lo hizo como responsable del cálculo. El neto no puede quedar negativo.
 * @throws AjusteDeLineaInvalido si falta el motivo, el monto no es válido, no cambia nada o el neto queda negativo.
 * @throws LineaNoEncontrada si la línea no es del recibo.
 */
export function ajustarLinea(lineas: readonly LineaGuardada[], ajuste: AjusteDeLinea): ReciboAjustado {
  const motivo = exigirAjusteValido(ajuste);
  const actual = lineas.find((linea) => linea.id === ajuste.lineaId);
  if (actual === undefined) throw new LineaNoEncontrada();
  if (actual.monto === ajuste.monto) throw new AjusteDeLineaInvalido('El monto es el mismo que ya tiene la línea.');
  const ajustada: LineaGuardada = {
    ...actual,
    monto: ajuste.monto,
    origen: 'ajuste_manual',
    motivoDeAjuste: motivo,
  };
  const nuevas = lineas.map((linea) => (linea.id === actual.id ? ajustada : linea));
  const totales = totalesDe(nuevas);
  if (totales.neto < 0) throw new AjusteDeLineaInvalido('Con ese monto el neto del recibo quedaría negativo.');
  return { lineas: nuevas, totales, bases: basesDe(nuevas), ajustada };
}
