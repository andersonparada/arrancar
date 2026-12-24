import { anioConNumero } from '@/modulos/core/utilidades/numero-con-anio';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Aplicacion, RenglonDeAplicacion } from '../../servicios/aplicaciones.api';

/** El número que ve el operador: «2026-3» para la aplicación 3 del año. */
export const numeroDeAplicacion = (aplicacion: Pick<Aplicacion, 'anio' | 'numero'>): string =>
  anioConNumero(aplicacion.anio, aplicacion.numero);

/** Los insumos en una línea: «Urea 2.5, Abono 1». */
export const insumosEnUnaLinea = (renglones: RenglonDeAplicacion[]): string =>
  renglones.map(({ articuloNombre, cantidad }) => `${articuloNombre} ${formatearCantidad(cantidad)}`).join(', ');

/** El título de la tarjeta: la aplicación y su número. */
export const tituloDeAplicacion = (aplicacion: Aplicacion): string => `Aplicación ${numeroDeAplicacion(aplicacion)}`;

/** Lo que muestra la tarjeta; el costo y la carencia solo si el servidor los mandó. */
export function resumenDeAplicacion(aplicacion: Aplicacion): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Ciclo', valor: aplicacion.cicloCodigo },
    { etiqueta: 'Fecha', valor: formatearFecha(aplicacion.fecha) },
    { etiqueta: 'Bodega', valor: aplicacion.bodegaNombre },
    { etiqueta: 'Parcela', valor: aplicacion.parcelaCodigo ?? 'Todo el ciclo' },
    { etiqueta: 'Insumos', valor: insumosEnUnaLinea(aplicacion.renglones), largo: true },
  ];
  if (aplicacion.aplicador) detalles.push({ etiqueta: 'Aplicador', valor: aplicacion.aplicador });
  if (aplicacion.carenciaHasta)
    detalles.push({ etiqueta: 'No cosechar antes del', valor: formatearFecha(aplicacion.carenciaHasta) });
  if (aplicacion.costoTotal !== null)
    detalles.push({ etiqueta: 'Costo', valor: formatearMonto(aplicacion.costoTotal) });
  if (aplicacion.estado === 'anulada')
    detalles.push({ etiqueta: 'Motivo de la anulación', valor: aplicacion.motivoDeAnulacion ?? '—', largo: true });
  return detalles;
}

/** Lo que se le dice al operador antes de anular: qué pasa con los insumos y con el costo. */
export function resumenDeAnulacionDeAplicacion(aplicacion: Aplicacion): string {
  const costo =
    aplicacion.costoTotal === null
      ? ''
      : ` y se revierte su costo de ${formatearMonto(aplicacion.costoTotal)} en el ciclo`;
  return (
    `La aplicación ${numeroDeAplicacion(aplicacion)} del ${formatearFecha(aplicacion.fecha)} queda anulada: ` +
    `los insumos (${insumosEnUnaLinea(aplicacion.renglones)}) vuelven a la bodega ${aplicacion.bodegaNombre}${costo}. ` +
    'No se borra: sigue en el historial con su motivo.'
  );
}
