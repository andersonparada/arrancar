import { primerDiaDelMes } from '../fechas-del-libro.js';
import { PeriodoDeAplicacionInvalido } from './errores-de-retenciones.js';
import { seAplicaEnElMesDeLaConstancia, type ReglaDeRetencion } from './reglas-de-retencion.js';

const MES_VALIDO = /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/;

/** El período con que nace una retención: el mes de la factura (la constancia todavía no existe). */
export const periodoPropuestoAlNacer = (fechaDeLaFactura: string): string => primerDiaDelMes(fechaDeLaFactura);

/**
 * El período de aplicación al amparar una retención con una constancia (§3.5, V-2): las de IVA de un agente y la del
 * 5 % del pequeño contribuyente, el mes de la **constancia**; la del ISR del opcional simplificado y las de la factura
 * especial conservan el de su factura.
 */
export function periodoAlAnotarLaConstancia(
  retencion: { regla: ReglaDeRetencion; periodoDeAplicacion: string },
  fechaDeLaConstancia: string,
): string {
  return seAplicaEnElMesDeLaConstancia(retencion.regla)
    ? primerDiaDelMes(fechaDeLaConstancia)
    : retencion.periodoDeAplicacion;
}

/**
 * Un período elegido a mano: cualquier fecha del mes sirve y se lleva al día uno.
 * @throws PeriodoDeAplicacionInvalido si no es una fecha.
 */
export function periodoEscogido(fecha: string): string {
  if (!MES_VALIDO.test(fecha)) throw new PeriodoDeAplicacionInvalido('Escoja un mes válido (AAAA-MM-DD).');
  return primerDiaDelMes(fecha);
}

/**
 * El mes que cuenta para bloquear un cambio sobre la retención: el de su período de aplicación, salvo en las de IVA de un
 * agente que aún no tienen constancia, cuyo mes de la factura es solo con el que nacen (se aplican en el mes de la
 * constancia, V-2). Para esas no hay mes que bloquee.
 */
export function periodoQueBloquea(retencion: {
  regla: ReglaDeRetencion;
  constanciaId: string | null;
  periodoDeAplicacion: string;
}): string | null {
  if (retencion.constanciaId === null && seAplicaEnElMesDeLaConstancia(retencion.regla)) return null;
  return retencion.periodoDeAplicacion;
}
