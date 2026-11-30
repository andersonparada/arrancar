import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { MetodoDeCosteo, PedidoDeCambioDeMetodo, PoliticaDeCosteo } from '../../servicios/metodo-de-costeo.api';
import { ETIQUETAS_DE_METODO } from '../compartido/etiquetas';

/** El cambio de método mientras se escribe: la autorización de la SAT y el motivo. */
export interface EdicionDeCambioDeMetodo {
  autorizacionSatNumero: string;
  autorizacionSatFecha: string;
  motivo: string;
}

export const cambioDeMetodoVacio = (): EdicionDeCambioDeMetodo => ({
  autorizacionSatNumero: '',
  autorizacionSatFecha: '',
  motivo: '',
});

/**
 * El día desde el que rige el cambio: el 1 de enero del año **siguiente** al de la autorización (ISR art. 41,
 * reglamento art. 31). Es solo para mostrarlo: el servidor lo calcula y no lo recibe.
 */
export function desdeDelCambio(fechaDeAutorizacion: string): string | null {
  const anio = /^(\d{4})-\d{2}-\d{2}$/.exec(fechaDeAutorizacion)?.[1];
  return anio ? `${Number(anio) + 1}-01-01` : null;
}

/** «Rige desde el 1 de enero de 2027», o un recordatorio de la regla mientras no hay fecha. */
export function textoDeCuandoRige(fechaDeAutorizacion: string): string {
  const desde = desdeDelCambio(fechaDeAutorizacion);
  if (!desde) return 'Rige desde el 1 de enero del año siguiente al de la autorización.';
  return `Rige desde el 1 de enero de ${desde.slice(0, 4)}.`;
}

/** El otro método: el único al que se puede pasar. La historia llega con el más reciente primero. */
export function metodoAlQueSePasa(politica: PoliticaDeCosteo): MetodoDeCosteo {
  const ultimo = politica.historia[0]?.metodo ?? politica.metodo;
  return ultimo === 'peps' ? 'promedio_ponderado' : 'peps';
}

/** Los campos que faltan o no valen, por nombre de campo del servidor. */
export function erroresDelCambio(edicion: EdicionDeCambioDeMetodo, hoy: string): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.autorizacionSatNumero.trim()) errores.autorizacionSatNumero = 'Escriba el número de la autorización.';
  if (!edicion.autorizacionSatFecha) errores.autorizacionSatFecha = 'Escriba la fecha de la autorización.';
  else if (edicion.autorizacionSatFecha > hoy) errores.autorizacionSatFecha = 'La fecha no puede ser futura.';
  return errores;
}

export function pedidoDelCambio(edicion: EdicionDeCambioDeMetodo, metodo: MetodoDeCosteo): PedidoDeCambioDeMetodo {
  return {
    metodo,
    autorizacionSatNumero: edicion.autorizacionSatNumero.trim(),
    autorizacionSatFecha: edicion.autorizacionSatFecha,
    motivo: textoONulo(edicion.motivo),
  };
}

/** La pregunta antes de cambiar: qué pasa con el costo y quién hace el ajuste. */
export function preguntaDeCambiar(metodo: MetodoDeCosteo, fechaDeAutorizacion: string): string {
  return `El costo de las salidas se calculará con «${ETIQUETAS_DE_METODO[metodo]}». ${textoDeCuandoRige(fechaDeAutorizacion)} Si ya hay movimientos desde esa fecha, se costearán de nuevo. El ajuste por el cambio lo hace el contador en la contabilidad, según la resolución de la SAT.`;
}
