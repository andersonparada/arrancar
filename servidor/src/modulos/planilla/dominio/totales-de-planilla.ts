import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { AvisoDeRecibo, ReciboCalculado } from './calculo/salida.js';
import { avisoDePeriodoDePago } from './avisos-de-puesto.js';
import type { ClaseDeTrabajo, Periodicidad } from './datos-de-puesto.js';
import type { TotalesDePlanilla } from './planilla.js';

type TotalesDeRecibo = Pick<ReciboCalculado, 'devengado' | 'descuentos' | 'neto' | 'aportes' | 'provisiones'>;

/** Los totales de la planilla: la suma de los de sus recibos, con dos decimales. */
export function totalesDeLaPlanilla(recibos: readonly TotalesDeRecibo[]): TotalesDePlanilla {
  const suma = (campo: keyof TotalesDeRecibo): string =>
    deCentavos(recibos.reduce((total, recibo) => total + recibo[campo], 0));
  return {
    totalDevengado: suma('devengado'),
    totalDescuentos: suma('descuentos'),
    totalNeto: suma('neto'),
    totalAportes: suma('aportes'),
    totalProvisiones: suma('provisiones'),
  };
}

/** Qué dato le falta a la ficha, como clave para el aviso (nunca el dato); `null` si no le falta ninguno. */
export function datosQueFaltan(dpi: string | null, fechaDeNacimiento: string | null): string | null {
  const faltan = [...(dpi ? [] : ['dpi']), ...(fechaDeNacimiento ? [] : ['nacimiento'])];
  return faltan.join('_') || null;
}

/**
 * Los avisos que vienen de la ficha de la persona y del plazo de pago de su grupo (no del cálculo): faltan datos, o se le
 * paga por mes siendo trabajo manual (CT art. 92). No bloquean y no llevan cifras.
 */
export function avisosDeLaFicha(
  persona: { datosIncompletos: boolean; datosQueFaltan?: string | null; claseDeTrabajo: ClaseDeTrabajo },
  periodicidad: Periodicidad,
): AvisoDeRecibo[] {
  const avisos: AvisoDeRecibo[] = [];
  if (persona.datosIncompletos) avisos.push({ codigo: 'datos_incompletos', detalle: persona.datosQueFaltan ?? null });
  const plazo = avisoDePeriodoDePago({ claseDeTrabajo: persona.claseDeTrabajo, periodicidad });
  if (plazo !== null) avisos.push({ codigo: plazo.codigo, detalle: null });
  return avisos;
}
