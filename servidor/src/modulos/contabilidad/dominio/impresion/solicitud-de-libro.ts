import { etiquetaDeClave } from '../cierre/calendario-de-cierre.js';
import { MES_DE_CIERRE, type ClaveDePeriodo, type EstadoDePeriodo } from '../periodo.js';
import { PeriodoSinCerrarParaImprimir, SolicitudDeImpresionInvalida } from './errores-de-impresion.js';
import type { SolicitudDeLibro } from './libros.js';

/** El mes (1 a 12) en que empieza la contabilidad, con su ejercicio, a partir de `AAAA-MM-DD`. */
export const mesDeInicioDe = (fechaDeInicio: string) => ({
  ejercicio: Number(fechaDeInicio.slice(0, 4)),
  mes: Number(fechaDeInicio.slice(5, 7)),
});

/**
 * Los meses que cubre una solicitud y que existen en la contabilidad: del 1 al 13 del rango, sin los anteriores al
 * mes del inicio de la contabilidad (antes no hay períodos).
 */
export function mesesDeLaSolicitud(solicitud: SolicitudDeLibro, fechaDeInicio: string): ClaveDePeriodo[] {
  const inicio = mesDeInicioDe(fechaDeInicio);
  const primero =
    solicitud.ejercicio === inicio.ejercicio ? Math.max(solicitud.desdeMes, inicio.mes) : solicitud.desdeMes;
  return Array.from({ length: Math.max(0, solicitud.hastaMes - primero + 1) }, (_, i) => ({
    ejercicio: solicitud.ejercicio,
    mes: primero + i,
  }));
}

const enRango = (mes: number) => Number.isInteger(mes) && mes >= 1 && mes <= MES_DE_CIERRE;

/** Los meses van de 1 a 13 y en orden. */
function exigirMesesEnOrden({ desdeMes, hastaMes }: SolicitudDeLibro): void {
  if (!enRango(desdeMes) || !enRango(hastaMes) || desdeMes > hastaMes)
    throw new SolicitudDeImpresionInvalida('Los meses van de 1 a 13 y el primero no puede pasar del último.');
}

/** El modo resumido es solo del Diario y el Libro de Inventarios es de todo el ejercicio. */
function exigirModoYAlcance({ libro, modo, desdeMes, hastaMes }: SolicitudDeLibro): void {
  if (modo === 'resumido' && libro !== 'diario')
    throw new SolicitudDeImpresionInvalida('El modo resumido solo existe en el Libro Diario.');
  if (libro === 'inventarios' && (desdeMes !== 1 || hastaMes !== MES_DE_CIERRE))
    throw new SolicitudDeImpresionInvalida('El Libro de Inventarios se imprime por ejercicio completo (meses 1 a 13).');
}

/**
 * Valida lo que pidió el usuario: meses de 1 a 13 en orden, el modo resumido solo en el Diario, el Libro de Inventarios
 * de todo el ejercicio (su balance es anual) y un ejercicio que no sea anterior al inicio de la contabilidad.
 * @throws SolicitudDeImpresionInvalida
 */
export function exigirSolicitudValida(solicitud: SolicitudDeLibro, fechaDeInicio: string): void {
  exigirMesesEnOrden(solicitud);
  exigirModoYAlcance(solicitud);
  const anteriorAlInicio =
    solicitud.ejercicio < mesDeInicioDe(fechaDeInicio).ejercicio ||
    mesesDeLaSolicitud(solicitud, fechaDeInicio).length === 0;
  if (anteriorAlInicio) throw new SolicitudDeImpresionInvalida('Ese rango es anterior al inicio de la contabilidad.');
}

/**
 * Los meses de una impresión en definitiva deben estar cerrados (o ya ser definitivos de una impresión anterior).
 * @throws PeriodoSinCerrarParaImprimir con el primer mes que falta.
 */
export function exigirMesesCerrados(
  meses: readonly ClaveDePeriodo[],
  existentes: ReadonlyArray<ClaveDePeriodo & { estado: EstadoDePeriodo }>,
): void {
  const estados = new Map(existentes.map((p) => [`${p.ejercicio}-${p.mes}`, p.estado]));
  const sinCerrar = meses.find((m) => (estados.get(`${m.ejercicio}-${m.mes}`) ?? 'abierto') === 'abierto');
  if (sinCerrar) throw new PeriodoSinCerrarParaImprimir(etiquetaDeClave(sinCerrar));
}
