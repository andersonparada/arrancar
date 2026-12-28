import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { Concepto } from '../../servicios/conceptos.api';
import type { DatosDeNovedad, PagoPorRevisar } from '../../servicios/novedades.api';
import { periodoPropuesto, type PrestacionAnual } from './periodo-de-prestacion';

/** La ventana «Pago de aguinaldo o Bono 14»: una novedad de monto que dice de qué período es (§26.7). */
export interface EdicionDePago {
  abierta: boolean;
  trabajadorId: string | null;
  conceptoId: string | null;
  fecha: string;
  monto: string;
  /** Primer día del período que paga. Se propone según la fecha mientras la persona no lo cambie. */
  periodo: string;
  periodoCambiadoAMano: boolean;
  observaciones: string;
}

export const pagoCerrado = (): EdicionDePago => ({
  abierta: false,
  trabajadorId: null,
  conceptoId: null,
  fecha: '',
  monto: '',
  periodo: '',
  periodoCambiadoAMano: false,
  observaciones: '',
});

/** La ventana recién abierta, con la fecha de la novedad ya escrita (el último día del período de la planilla). */
export const pagoNuevo = (fecha: string): EdicionDePago => ({ ...pagoCerrado(), abierta: true, fecha });

/** La prestación que paga un concepto, por su naturaleza; `null` si no es de aguinaldo ni de Bono 14. */
export function prestacionDelConcepto(concepto: Pick<Concepto, 'naturaleza'> | undefined): PrestacionAnual | null {
  return concepto?.naturaleza === 'aguinaldo' || concepto?.naturaleza === 'bono_14' ? concepto.naturaleza : null;
}

/** Los conceptos de ingreso de monto fijo que pagan aguinaldo o Bono 14: los únicos que llevan período. */
export const conceptosDePrestacion = (conceptos: Concepto[]): Concepto[] =>
  conceptos.filter(
    (c) => c.activo && c.tipo === 'ingreso' && c.formaDeCalculo === 'monto_fijo' && prestacionDelConcepto(c) !== null,
  );

/**
 * Pone el período que corresponde a la fecha y a la prestación mientras la persona no lo haya cambiado; si ya lo cambió,
 * no lo toca. Sin prestación o sin fecha no hay qué proponer.
 */
export function conPeriodoPropuesto(edicion: EdicionDePago, prestacion: PrestacionAnual | null): EdicionDePago {
  if (edicion.periodoCambiadoAMano || prestacion === null || !edicion.fecha) return edicion;
  const periodo = periodoPropuesto(prestacion, edicion.fecha);
  // La misma edición si no cambia: quien la observa la vuelve a asignar y entraría en un ciclo sin fin.
  return periodo === edicion.periodo ? edicion : { ...edicion, periodo };
}

const FORMA_DEL_MONTO = /^\d{1,12}(\.\d{1,2})?$/;

/** Lo que falta o está mal, por campo, antes de molestar al servidor. */
export function problemasDelPago(edicion: EdicionDePago, prestacion: PrestacionAnual | null): Record<string, string> {
  const problemas: Record<string, string> = {};
  if (!edicion.trabajadorId) problemas.trabajadorId = 'Elija a la persona.';
  if (!edicion.conceptoId || prestacion === null) problemas.conceptoId = 'Elija el concepto de aguinaldo o de Bono 14.';
  if (!edicion.fecha) problemas.fecha = 'Escriba la fecha del pago.';
  if (!FORMA_DEL_MONTO.test(edicion.monto.trim())) {
    problemas.monto = 'Escriba el monto en quetzales, con hasta dos decimales. Ejemplo: 1250.50';
  }
  if (!edicion.periodo) problemas.periodoDePrestacion = 'Escriba el período que paga.';
  return problemas;
}

/** Lo que se manda a revisar antes de registrar; `null` mientras falte o esté mal algún dato. */
export function pagoPorRevisar(edicion: EdicionDePago, prestacion: PrestacionAnual | null): PagoPorRevisar | null {
  if (!edicion.abierta || Object.keys(problemasDelPago(edicion, prestacion)).length > 0) return null;
  const { trabajadorId, conceptoId, fecha, monto, periodoDePrestacion } = datosDelPago(edicion);
  return {
    trabajadorId,
    conceptoId: conceptoId as string,
    fecha,
    monto: monto as string,
    periodoDePrestacion: periodoDePrestacion as string,
  };
}

/** La novedad que se manda: un monto con su concepto y el período de la prestación. */
export function datosDelPago(edicion: EdicionDePago): DatosDeNovedad {
  return {
    trabajadorId: edicion.trabajadorId as string,
    fecha: edicion.fecha,
    clase: 'monto',
    conceptoId: edicion.conceptoId,
    monto: sinMiles(edicion.monto.trim()),
    periodoDePrestacion: edicion.periodo,
    observaciones: edicion.observaciones.trim() || null,
  };
}
