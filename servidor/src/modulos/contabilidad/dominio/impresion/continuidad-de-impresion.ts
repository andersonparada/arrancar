import { etiquetaDeClave } from '../cierre/calendario-de-cierre.js';
import type { ClaveDePeriodo } from '../periodo.js';
import { SolicitudConHuecoEnElLibro } from './errores-de-impresion.js';
import { mesDeInicioDe } from './solicitud-de-libro.js';

/** Los meses de un ejercicio que cubre una impresión vigente. */
export interface MesesImpresos {
  ejercicio: number;
  desdeMes: number;
  hastaMes: number;
}

const posicion = ({ ejercicio, mes }: ClaveDePeriodo) => ejercicio * 13 + mes;

const cubre = (impresos: readonly MesesImpresos[], clave: ClaveDePeriodo): MesesImpresos | undefined =>
  impresos.find((i) => i.ejercicio === clave.ejercicio && i.desdeMes <= clave.mes && clave.mes <= i.hastaMes);

/** El mes que sigue a uno impreso: tras diciembre sigue enero, salvo que el 13 también esté impreso. */
function mesSiguiente(clave: ClaveDePeriodo, impresos: readonly MesesImpresos[]): ClaveDePeriodo {
  if (clave.mes === 12 && cubre(impresos, { ejercicio: clave.ejercicio, mes: 13 })) return { ...clave, mes: 13 };
  if (clave.mes >= 12) return { ejercicio: clave.ejercicio + 1, mes: 1 };
  return { ejercicio: clave.ejercicio, mes: clave.mes + 1 };
}

/**
 * El primer mes del libro que falta imprimir: empieza en el mes del inicio de la contabilidad y avanza mientras una
 * impresión vigente cubra el mes en que está.
 */
export function primerMesSinImprimir(datos: {
  impresos: readonly MesesImpresos[];
  fechaDeInicio: string;
}): ClaveDePeriodo {
  const { impresos, fechaDeInicio } = datos;
  let cursor = mesDeInicioDe(fechaDeInicio);
  for (let cubierto = cubre(impresos, cursor); cubierto; cubierto = cubre(impresos, cursor))
    cursor = mesSiguiente({ ejercicio: cursor.ejercicio, mes: cubierto.hastaMes }, impresos);
  return cursor;
}

/**
 * Un libro habilitado se imprime en orden cronológico: la solicitud no puede empezar después del primer mes que falta
 * imprimir (un hueco dejaría folios posteriores para meses anteriores y saldos arrastrados de meses que pueden cambiar).
 * @throws SolicitudConHuecoEnElLibro con el mes que debe imprimirse antes.
 */
export function exigirContinuidad(datos: {
  primeroPedido: ClaveDePeriodo;
  impresos: readonly MesesImpresos[];
  fechaDeInicio: string;
}): void {
  const pendiente = primerMesSinImprimir(datos);
  if (posicion(pendiente) < posicion(datos.primeroPedido))
    throw new SolicitudConHuecoEnElLibro(etiquetaDeClave(pendiente));
}
