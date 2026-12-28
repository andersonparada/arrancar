import { randomUUID } from 'node:crypto';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { basesDe } from './calculo/bases.js';
import type { RecalculoDelRecibo } from './calculo/recalculo.js';
import type { AvisoDeRecibo, BasesDelRecibo, LineaCalculada } from './calculo/salida.js';
import { totalesDe, type TotalesDelRecibo } from './calculo/totales.js';
import {
  AjusteDeLineaInvalido,
  AjusteSobreElSaldo,
  CuotaLaboralSobreLaLegal,
  LineaNoAjustable,
  LineaNoEncontrada,
} from './errores-de-planilla.js';
import { LARGO_DEL_MOTIVO, motivoValido } from './motivos-de-planilla.js';
import { porQueNoSeAjusta } from './lineas-no-ajustables.js';
import { motivoConPeticion } from './plan-del-ajuste.js';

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
  /** Solo para cobrar más que la cuota del plan de un anticipo o de una deuda por daños. */
  peticionDePagoAnticipado?: string;
}

/** Un recibo guardado vuelto a calcular: sus líneas, bases y totales con lo que quedó. */
export interface ReciboRecalculado {
  lineas: LineaGuardada[];
  totales: TotalesDelRecibo;
  bases: BasesDelRecibo;
  /** Con las líneas que dependen de las demás ya recalculadas: `null` si no se revisó el mínimo. */
  bajoElMinimo: boolean | null;
  /** Los avisos de los embargos con las líneas que quedaron: `null` si no se recalculó. */
  avisosDeEmbargos: AvisoDeRecibo[] | null;
  /** La cuota del IGSS fijada a mano que bajó a la legal porque cambió el salario; `null` si no. */
  cuotaRecortada: AvisoDeRecibo | null;
}

/** El recibo después de un ajuste, con la línea como quedó. */
export interface ReciboAjustado extends ReciboRecalculado {
  ajustada: LineaGuardada;
}

/** Recalcula lo que depende de las líneas del recibo después de un ajuste (cuotas, aportes, provisiones, ISR). */
export type RecalculoDeDependientes = (lineas: readonly LineaGuardada[]) => RecalculoDelRecibo;

/**
 * Las líneas recalculadas con su identificador: las que ya existían lo conservan (y su motivo); las que aparecen o
 * cambian de concepto reciben uno nuevo. Las que no vuelven a salir desaparecen (p. ej. la cuota con base cero). Un
 * identificador que una línea conserva no se le da a otra, y dos descuentos del mismo concepto no se intercambian.
 */
function conIdentificadores(nuevas: readonly LineaCalculada[], antes: readonly LineaGuardada[]): LineaGuardada[] {
  const conservados = new Set(nuevas.flatMap((linea) => ('id' in linea ? [linea.id] : [])));
  const libres = antes.filter(({ id }) => !conservados.has(id));
  return nuevas.map((linea) => {
    if ('id' in linea) return linea as LineaGuardada;
    const i = libres.findIndex((previa) => esLaMisma(previa, linea));
    const previa = i >= 0 ? libres.splice(i, 1)[0] : undefined;
    return { ...linea, id: previa?.id ?? randomUUID(), motivoDeAjuste: null };
  });
}

const esLaMisma = (previa: LineaGuardada, linea: LineaCalculada): boolean =>
  previa.conceptoId === linea.conceptoId &&
  previa.origen === linea.origen &&
  previa.descuentoProgramadoId === linea.descuentoProgramadoId;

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

const enQuetzales = (centavos: number): string =>
  `Q${(centavos / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

/**
 * En el finiquito, un descuento programado no se retiene por encima de su saldo al corte (CT arts. 99 y 100): el ajuste
 * mayor se rechaza. Sin saldo conocido (voluntario por cuota sin total) no hay tope.
 */
function exigirAjusteDentroDelSaldo(ajustada: LineaGuardada, saldos: ReadonlyMap<string, number> | undefined): void {
  const saldo = ajustada.descuentoProgramadoId === null ? undefined : saldos?.get(ajustada.descuentoProgramadoId);
  if (saldo === undefined || ajustada.monto <= saldo) return;
  throw new AjusteSobreElSaldo(
    `El ajuste (${enQuetzales(ajustada.monto)}) supera el saldo del descuento (${enQuetzales(saldo)}). ` +
      'Si el trabajador debe más, registre esa deuda o ese anticipo antes de ajustar.',
  );
}

/** La cuota laboral del IGSS se puede bajar a mano (la diferencia la asume la empresa), nunca subir sobre la legal. */
function exigirCuotaHastaLaLegal(ajustada: LineaGuardada, legal: number | undefined): void {
  if (ajustada.naturaleza !== 'igss_laboral' || legal === undefined || ajustada.monto <= legal) return;
  throw new CuotaLaboralSobreLaLegal(
    `La cuota laboral del IGSS de este recibo es de ${enQuetzales(legal)}: no se puede descontar más que eso.`,
  );
}

/**
 * Los totales de las líneas; el neto no puede quedar negativo ni el descuento ajustado recortarse por falta de neto. Con
 * `reduceConAviso` (descuento programado de un finiquito) lo ajustado se reduce a lo disponible con aviso y solo el neto
 * negativo rechaza.
 */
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
 * líneas ajustadas antes siguen fijas. Sin `recalcular` solo se cambia la línea. El neto no puede quedar negativo; en el
 * finiquito, un descuento programado ajustado por encima de lo disponible se reduce con aviso y por encima de su saldo se rechaza.
 * @throws AjusteDeLineaInvalido si falta el motivo, el monto no es válido, no cambia nada o el neto queda negativo.
 * @throws AjusteSobreElSaldo si el ajuste de un descuento programado del finiquito pasa de su saldo.
 * @throws LineaNoEncontrada si la línea no es del recibo.
 * @throws LineaNoAjustable si la línea sale de una condonación, un reintegro o la cuota del IGSS que asume el patrono.
 */
export function ajustarLinea(
  lineas: readonly LineaGuardada[],
  ajuste: AjusteDeLinea,
  recalcular?: RecalculoDeDependientes,
): ReciboAjustado {
  const motivo = exigirAjusteValido(ajuste);
  const ajustada = lineaAjustada(lineas, {
    ajuste,
    motivo: motivoConPeticion(motivo, ajuste.peticionDePagoAnticipado),
  });
  const cambiadas = lineas.map((linea) => (linea.id === ajustada.id ? ajustada : linea));
  const recalculo = recalcular?.(cambiadas);
  const nuevas = recalculo === undefined ? cambiadas : conIdentificadores(recalculo.lineas, lineas);
  const quedo = nuevas.find((linea) => linea.id === ajustada.id) ?? ajustada;
  exigirAjusteDentroDelSaldo(ajustada, recalculo?.saldosDeDescuentos);
  exigirCuotaHastaLaLegal(ajustada, recalculo?.cuotaLaboralLegal);
  const totales = exigirNetoNoNegativo(nuevas, seAdmiteElMonto({ ajustada, quedo, recalculo }));
  return { lineas: nuevas, totales, bases: basesDe(nuevas), ajustada: quedo, ...decisionesDe(recalculo) };
}

/** En el finiquito, un descuento programado puede quedar reducido (avisa); en lo demás el monto escrito queda tal cual. */
function seAdmiteElMonto(datos: {
  ajustada: LineaGuardada;
  quedo: LineaGuardada;
  recalculo: RecalculoDelRecibo | undefined;
}): boolean {
  const { ajustada, quedo, recalculo } = datos;
  const reduceConAviso = ajustada.descuentoProgramadoId !== null && recalculo?.saldosDeDescuentos !== undefined;
  return reduceConAviso || quedo.monto === ajustada.monto;
}

/** Lo que el recálculo volvió a decidir del recibo; `null` si no hubo. */
const decisionesDe = (recalculo: RecalculoDelRecibo | undefined) => ({
  bajoElMinimo: recalculo?.bajoElMinimo ?? null,
  avisosDeEmbargos: recalculo?.avisosDeEmbargos ?? null,
  cuotaRecortada:
    recalculo?.cuotaRecortadaA === undefined
      ? null
      : {
          codigo: 'cuota_del_igss_recortada',
          // Sin cifra en el texto: con la cuota y la tasa se calcula el salario (§37.25, 7).
          detalle: null,
          monto: deCentavos(recalculo.cuotaRecortadaA),
        },
});

/** La línea con su monto fijado a mano: lo que no cupo en el neto deja de ser pendiente (el monto es el que se escribió). */
function lineaAjustada(
  lineas: readonly LineaGuardada[],
  datos: { ajuste: AjusteDeLinea; motivo: string },
): LineaGuardada {
  const { ajuste, motivo } = datos;
  const actual = lineas.find((linea) => linea.id === ajuste.lineaId);
  if (actual === undefined) throw new LineaNoEncontrada();
  const porQueNo = porQueNoSeAjusta(actual.naturaleza);
  if (porQueNo !== undefined) throw new LineaNoAjustable(porQueNo);
  if (actual.monto === ajuste.monto) throw new AjusteDeLineaInvalido('El monto es el mismo que ya tiene la línea.');
  return {
    ...actual,
    monto: ajuste.monto,
    pendienteNoDescontado: 0,
    montoAjustado: actual.descuentoProgramadoId === null ? null : ajuste.monto,
    origen: 'ajuste_manual',
    origenAntesDelAjuste: actual.origen === 'ajuste_manual' ? actual.origenAntesDelAjuste : actual.origen,
    motivoDeAjuste: motivo,
    repartoPorFuente: null,
    tiempoPerdido: tiempoPerdidoHasta(actual.tiempoPerdido, ajuste.monto),
  };
}

/** De un complemento ajustado, el tiempo perdido no pasa de lo que la línea paga ahora. */
const tiempoPerdidoHasta = (perdido: number | null | undefined, monto: number): number | null =>
  Math.min(perdido ?? 0, monto) || null;

/**
 * Vuelve a medir un recibo sin cambiar nada a mano: el de la relación posterior de la misma persona cuando se ajusta el
 * anterior de un finiquito (PL-8f). Lo que ya estaba fijado a mano sigue fijo.
 * @throws AjusteDeLineaInvalido si el neto quedaría negativo.
 */
export function recalcularRecibo(
  lineas: readonly LineaGuardada[],
  recalcular: RecalculoDeDependientes,
): ReciboRecalculado {
  const recalculo = recalcular(lineas);
  const nuevas = conIdentificadores(recalculo.lineas, lineas);
  const totales = exigirNetoNoNegativo(nuevas, true);
  return { lineas: nuevas, totales, bases: basesDe(nuevas), ...decisionesDe(recalculo) };
}
