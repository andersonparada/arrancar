import { formatearCantidad, formatearFecha, formatearOpcion } from '@/modulos/core/utilidades/formato';
import type { Aplicacion } from '../../servicios/aplicaciones.api';
import { OPCIONES_DE_UNIDAD_DE_DOSIS } from '../productos-sanitarios/edicion-de-producto-sanitario';
import { OPCIONES_DE_VIA } from './edicion-de-aplicacion';

/** La segunda línea de una aplicación: dosis, vía, motivo y quién la aplicó, sin lo que no se anotó. */
export function detalleDeAplicacion(aplicacion: Aplicacion): string {
  const dosis =
    aplicacion.dosis === null
      ? null
      : `${formatearCantidad(aplicacion.dosis)} ${formatearOpcion(OPCIONES_DE_UNIDAD_DE_DOSIS, aplicacion.unidadDeDosis)}`;
  const via = aplicacion.via ? formatearOpcion(OPCIONES_DE_VIA, aplicacion.via) : null;
  const quien = aplicacion.aplicadoPor ? `aplicó ${aplicacion.aplicadoPor}` : null;
  return [dosis, via, aplicacion.motivo, quien].filter(Boolean).join(' · ');
}

/** El último día de retiro cuenta: el servidor lo trata como retiro todavía, así que el texto dice «inclusive». */
export const textoDeRetiroDeLeche = (fecha: string): string =>
  `Su leche no se entrega hasta el ${formatearFecha(fecha)} inclusive`;
export const textoDeRetiroDeCarne = (fecha: string): string =>
  `No se vende ni se consume su carne hasta el ${formatearFecha(fecha)} inclusive`;

export const textoDeRetiroDeHuevos = (fecha: string): string =>
  `No se venden ni se consumen sus huevos hasta el ${formatearFecha(fecha)} inclusive`;

/**
 * Qué se hace con una aplicación mala: las que descargaron inventario o dejaron retiro de huevos se anulan; las demás
 * se eliminan.
 */
export function accionParaCorregir(aplicacion: Aplicacion): 'anular' | 'eliminar' | null {
  if (aplicacion.estado !== 'vigente') return null;
  return aplicacion.documentoDeInventarioId || aplicacion.retiroDeHuevosHasta ? 'anular' : 'eliminar';
}
