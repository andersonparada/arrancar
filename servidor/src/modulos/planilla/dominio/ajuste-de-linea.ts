import { randomUUID } from 'node:crypto';
import { basesDe } from './calculo/bases.js';
import type { RecalculoDelRecibo } from './calculo/recalculo.js';
import type { AvisoDeRecibo, BasesDelRecibo, LineaCalculada } from './calculo/salida.js';
import { totalesDe, type TotalesDelRecibo } from './calculo/totales.js';
import { AjusteDeLineaInvalido, LineaNoAjustable, LineaNoEncontrada } from './errores-de-planilla.js';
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
  /** Con las líneas que dependen de las demás ya recalculadas: `null` si no se revisó el mínimo. */
  bajoElMinimo: boolean | null;
  /** Los avisos de los embargos con las líneas que quedaron: `null` si no se recalculó. */
  avisosDeEmbargos: AvisoDeRecibo[] | null;
}

/** Recalcula lo que depende de las líneas del recibo después de un ajuste (cuotas, aportes, provisiones, ISR). */
export type RecalculoDeDependientes = (lineas: readonly LineaGuardada[]) => RecalculoDelRecibo;

/**
 * Las líneas recalculadas con su identificador: las que ya existían lo conservan (y su motivo); las que aparecen o
 * cambian de concepto reciben uno nuevo. Las que no vuelven a salir desaparecen (p. ej. la cuota con base cero).
 */
function conIdentificadores(nuevas: readonly LineaCalculada[], antes: readonly LineaGuardada[]): LineaGuardada[] {
  const libres = [...antes];
  return nuevas.map((linea) => {
    if ('id' in linea) return linea as LineaGuardada;
    const i = libres.findIndex((previa) => previa.conceptoId === linea.conceptoId && previa.origen === linea.origen);
    const previa = i >= 0 ? libres.splice(i, 1)[0] : undefined;
    return { ...linea, id: previa?.id ?? randomUUID(), motivoDeAjuste: null };
  });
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

/** Los totales de las líneas; el neto no puede quedar negativo ni el descuento ajustado recortarse por falta de neto. */
function exigirNetoNoNegativo(lineas: readonly LineaGuardada[], ajusteIntacto: boolean) {
  const totales = totalesDe(lineas);
  if (totales.neto < 0 || !ajusteIntacto) {
    throw new AjusteDeLineaInvalido('Con ese monto el neto del recibo quedaría negativo.');
  }
  return totales;
}

/**
 * Cambia el monto de una línea del recibo con un motivo (origen `ajuste_manual`), recalcula con `recalcular` lo que depende
 * de ella (IGSS, IRTRA, INTECAP, provisiones, ISR y demás porcentajes) y las bases y los totales con lo que queda (§24). Las
 * líneas ajustadas antes siguen fijas. Sin `recalcular` solo se cambia la línea. El neto no puede quedar negativo.
 * @throws AjusteDeLineaInvalido si falta el motivo, el monto no es válido, no cambia nada o el neto queda negativo.
 * @throws LineaNoEncontrada si la línea no es del recibo.
 * @throws LineaNoAjustable si la línea sale de una condonación, un reintegro o la cuota del IGSS que asume el patrono.
 */
export function ajustarLinea(
  lineas: readonly LineaGuardada[],
  ajuste: AjusteDeLinea,
  recalcular?: RecalculoDeDependientes,
): ReciboAjustado {
  const motivo = exigirAjusteValido(ajuste);
  const ajustada = lineaAjustada(lineas, { ajuste, motivo });
  const cambiadas = lineas.map((linea) => (linea.id === ajustada.id ? ajustada : linea));
  const recalculo = recalcular?.(cambiadas);
  const nuevas = recalculo === undefined ? cambiadas : conIdentificadores(recalculo.lineas, lineas);
  const quedo = nuevas.find((linea) => linea.id === ajustada.id) ?? ajustada;
  const totales = exigirNetoNoNegativo(nuevas, quedo.monto === ajustada.monto);
  return {
    lineas: nuevas,
    totales,
    bases: basesDe(nuevas),
    ajustada: quedo,
    bajoElMinimo: recalculo?.bajoElMinimo ?? null,
    avisosDeEmbargos: recalculo?.avisosDeEmbargos ?? null,
  };
}

/** Son reflejo de un documento o de un cálculo: a mano pagarían dos veces, cobrarían lo perdonado o descuadrarían el IGSS. */
const POR_QUE_NO_SE_AJUSTA: Partial<Record<LineaGuardada['naturaleza'], string>> = {
  reintegro_de_descuento: 'Anule el reintegro y regístrelo con el monto correcto',
  condonacion_de_deuda:
    'El monto sale de la condonación registrada y no se cambia en el recibo; si está mal, consulte a su contador',
  condonacion_aplicada:
    'El monto sale de la condonación registrada y no se cambia en el recibo; si está mal, consulte a su contador',
  igss_laboral_asumida: 'Se calcula sola con la cuota del IGSS',
};

/** La línea con su monto fijado a mano: lo que no cupo en el neto deja de ser pendiente (el monto es el que se escribió). */
function lineaAjustada(
  lineas: readonly LineaGuardada[],
  datos: { ajuste: AjusteDeLinea; motivo: string },
): LineaGuardada {
  const { ajuste, motivo } = datos;
  const actual = lineas.find((linea) => linea.id === ajuste.lineaId);
  if (actual === undefined) throw new LineaNoEncontrada();
  const porQueNo = POR_QUE_NO_SE_AJUSTA[actual.naturaleza];
  if (porQueNo !== undefined) throw new LineaNoAjustable(porQueNo);
  if (actual.monto === ajuste.monto) throw new AjusteDeLineaInvalido('El monto es el mismo que ya tiene la línea.');
  return { ...actual, monto: ajuste.monto, pendienteNoDescontado: 0, origen: 'ajuste_manual', motivoDeAjuste: motivo };
}
