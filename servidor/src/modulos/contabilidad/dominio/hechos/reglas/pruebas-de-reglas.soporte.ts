import type { EventoParaRegla, LineaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';

/** Un evento ya guardado en el registro, como lo recibe una regla. */
export const evento = (nombre: string, datos: object): EventoParaRegla => ({
  id: 'evento-1',
  nombre,
  version: 1,
  datos,
  ocurridoEn: new Date('2026-05-04T12:00:00Z'),
});

/** Las líneas de una partida planeada (falla si el plan no es una partida). */
export function lineasDe(plan: PlanDeHecho): LineaPlanificada[] {
  if (plan.tipo !== 'partida') throw new Error('Se esperaba una partida.');
  return plan.partida.lineas;
}

/** Lo que suma el Debe menos lo que suma el Haber de una partida planeada: debe ser cero. */
export function descuadre(plan: PlanDeHecho): number {
  return lineasDe(plan).reduce((suma, { debe, haber }) => suma + debe - haber, 0);
}
