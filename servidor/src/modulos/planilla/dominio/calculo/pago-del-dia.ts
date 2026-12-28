import type { ContextoDeCalculo } from './contexto.js';
import { estaDeGoce } from './dias-de-goce.js';
import { diasPorFecha } from './dias-por-fecha.js';
import type { NovedadDeCalculo } from './entrada.js';
import { ausenciaCubre } from './incapacidad.js';
import { novedadesPagables } from './lineas-de-novedades.js';
import type { AvisoDeRecibo } from './salida.js';

/** ¿Con esas novedades, ese día lleva trabajo, permiso con goce o vacaciones pagadas? */
export function tienePagoEseDia(
  fecha: string,
  novedades: readonly NovedadDeCalculo[],
  contexto: ContextoDeCalculo,
): boolean {
  const delDia = novedades.filter((novedad) => novedad.fecha === fecha);
  const trabajo = diasPorFecha(delDia, contexto.entrada.tramos).get(fecha);
  const permiso = novedades.some(
    (novedad) => novedad.motivoDeAusencia === 'permiso_con_goce' && ausenciaCubre(novedad, fecha),
  );
  return (trabajo !== undefined && trabajo.cuenta.num > 0n) || permiso || estaDeGoce(contexto, fecha);
}

/**
 * Otra planilla ya pagó el primer día de la incapacidad y esta trae trabajo o permiso de esa fecha: se pagaría dos veces,
 * y quien calcula tiene que revisarlo.
 */
export function avisosDeDobleDia(contexto: ContextoDeCalculo): AvisoDeRecibo[] {
  const pendientes = novedadesPagables(contexto);
  return [...contexto.entrada.yaPagado.primerDia]
    .filter(([fecha, monto]) => monto > 0 && tienePagoEseDia(fecha, pendientes, contexto))
    .map(([fecha]) => ({ codigo: 'primer_dia_ya_pagado', detalle: fecha }));
}
