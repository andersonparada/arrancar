/**
 * Cuánto sube el estimado de T-1 al guardar en vivo el día de la cuadrilla: quienes se quedan en T-1, con el día
 * entero, su séptimo, su bonificación y las cargas de la finca, con las mismas cuentas de Planilla y Cultivos. Puro.
 */
import { estimarManoDeObra } from '../../modulos/cultivos/dominio/mano-de-obra-estimada.js';
import { costoEstimadoPorLabor } from '../../modulos/planilla/dominio/dias-de-cuadrilla/costo-estimado.js';
import { DIA_ENTERO } from '../../modulos/planilla/dominio/dias-de-cuadrilla/partes-del-dia.js';
import { FACTORES, JORNAL } from '../finca/datos.js';

/** La bonificación incentivo de ley, al mes, y los días trabajados que dan un séptimo. */
const BONIFICACION_MENSUAL = 25_000;
const DIVISOR_DEL_SEPTIMO = 6;

/** En centavos. Las ocho horas de riego de la finca se pagan igual que un jornal. */
export function subidaDeT1(personas: number): number {
  const delDia = {
    ...{ laborDelDiaId: 'hoy', conSueldo: false, cotiza: true, salarialCentavos: personas * JORNAL },
    ...{ aparteCentavos: 0, partes: personas * DIA_ENTERO, pendientes: personas, incompletos: 0 },
    bonificacionMensualCentavos: BONIFICACION_MENSUAL,
  };
  const estimada = estimarManoDeObra(costoEstimadoPorLabor([delDia], DIVISOR_DEL_SEPTIMO), {
    factorDePrestaciones: FACTORES.prestaciones,
    factorDeCuotasPatronales: FACTORES.patronales,
  });
  return estimada.totalCentavos ?? 0;
}
