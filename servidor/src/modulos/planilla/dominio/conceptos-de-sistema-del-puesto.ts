import { cobraPorCalendario, type DatosDePuesto } from './datos-de-puesto.js';
import { CONCEPTOS_DE_LEY } from './conceptos-de-ley.js';

/** Un concepto que el motor pone solo: el puesto lo muestra de lectura, nunca lo guarda (dictamen §22, D22-1 y D22-4). */
export interface ConceptoDeSistemaDelPuesto {
  claveDeSistema: string;
  nombre: string;
}

const nombreDe = (claveDeSistema: string): ConceptoDeSistemaDelPuesto => ({
  claveDeSistema,
  nombre:
    CONCEPTOS_DE_LEY.find((concepto) => concepto.claveDeSistema === claveDeSistema)?.datos.nombre ?? claveDeSistema,
});

type Pago = Pick<DatosDePuesto, 'tipoDePago' | 'unidadDelSalario'>;

/** Séptimo día: jornal, destajo y mixto; nunca el sueldo mensual, quincenal ni semanal, que ya lo incluye (CT art. 129). */
const llevaSeptimo = ({ tipoDePago, unidadDelSalario }: Pago) =>
  !cobraPorCalendario(tipoDePago) || unidadDelSalario === 'dia' || unidadDelSalario === 'hora';

/** Asueto pagado: el sueldo por mes o quincena ya lo incluye; con la unidad sin escribir no se adivina. */
const llevaAsueto = ({ tipoDePago, unidadDelSalario }: Pago) =>
  !cobraPorCalendario(tipoDePago) || unidadDelSalario === 'semana';

/**
 * Lo que el motor agrega a quien ocupa el puesto, para mostrarlo de solo lectura: la bonificación incentivo siempre,
 * el séptimo día y el asueto pagado según cómo se pague.
 */
export function conceptosDeSistemaDelPuesto(pago: Pago): ConceptoDeSistemaDelPuesto[] {
  return [
    nombreDe('bonificacion_incentivo'),
    ...(llevaSeptimo(pago) ? [nombreDe('septimo_dia')] : []),
    ...(llevaAsueto(pago) ? [nombreDe('asueto_pagado')] : []),
  ];
}
