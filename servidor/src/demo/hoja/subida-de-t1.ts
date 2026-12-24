/**
 * Cuánto sube el estimado de T-1 al guardar en vivo el día de la cuadrilla: quienes se quedan en T-1, con el día
 * entero, su séptimo, su bonificación y las cargas de la finca, con las mismas cuentas de Planilla y Cultivos. Puro.
 */
import { estimarManoDeObra } from '../../modulos/cultivos/dominio/mano-de-obra-estimada.js';
import { costoEstimadoPorLabor } from '../../modulos/planilla/dominio/dias-de-cuadrilla/costo-estimado.js';
import { DIA_ENTERO } from '../../modulos/planilla/dominio/dias-de-cuadrilla/partes-del-dia.js';
import { FIESTAS_DE_LA_FINCA, jornadaDe } from '../calendario.js';
import { FACTORES, JORNAL } from '../finca/datos.js';
import type { CostoDeT1 } from './finca-cifras.js';
import { quetzales } from './formato.js';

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

export interface GuardadoDeT1 {
  t1: CostoDeT1;
  /** Quienes quedan anotados en T-1 con lo que se hace en vivo. */
  personas: number;
  dia: string;
}

/**
 * Las cifras de T-1 para la hoja. Solo en un día completo se promete que suben: lo trabajado en asueto, medio asueto o
 * descanso no entra en el estimado, lo revisa la oficina.
 */
export function lineasDeT1({ t1, personas, dia }: GuardadoDeT1): string[] {
  const registrado = `Registrado ${quetzales(t1.registrado)}`;
  if (jornadaDe(dia, FIESTAS_DE_LA_FINCA) !== 'completa') {
    return [
      registrado,
      'Hoy es asueto, medio día o descanso: no diga que el estimado sube al guardar (ese trabajo lo revisa la oficina)',
      `Estimado de la cuadrilla ${quetzales(t1.estimado)}`,
      `Total ${quetzales(t1.total)}`,
    ];
  }
  const subida = subidaDeT1(personas);
  const despues = (antes: number | null) => quetzales(antes === null ? null : antes + subida);
  return [
    registrado,
    `Al guardar el día, el estimado y el total suben ${quetzales(subida)}`,
    `Estimado de la cuadrilla, antes de guardarlo ${quetzales(t1.estimado)}; después ${despues(t1.estimado)}`,
    `Total, antes ${quetzales(t1.total)}; después ${despues(t1.total)}`,
  ];
}
