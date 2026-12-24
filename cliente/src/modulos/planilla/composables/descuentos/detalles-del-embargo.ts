import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { SolicitudPendiente } from '../../servicios/embargos.tipos';
import { TITULOS_DE_AUTORIZACION } from '../embargos/textos-de-autorizaciones';

/** A favor de quién se retiene y, en un embargo, el oficio y cuándo se recibió: se ve sin abrir nada. */
export function detallesDelTercero({ beneficiario, orden, fechaDeNotificacion }: Descuento): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  if (beneficiario) detalles.push({ etiqueta: 'Beneficiario', valor: beneficiario.nombre, largo: true });
  if (!orden) return detalles;
  if (orden.porCompletar) detalles.push({ etiqueta: 'Datos del oficio', valor: 'Sin completar', largo: true });
  if (orden.oficioFecha) {
    const numero = orden.oficioNumero ?? 'sin número';
    detalles.push({ etiqueta: 'Oficio', valor: `${numero} del ${formatearFecha(orden.oficioFecha)}`, largo: true });
  }
  if (fechaDeNotificacion) detalles.push({ etiqueta: 'Recibida el', valor: formatearFecha(fechaDeNotificacion) });
  return detalles;
}

/** Lo que espera a otra persona, dicho por su nombre: «Terminar la orden». */
export const textoDeLoPendiente = (pendientes: readonly SolicitudPendiente[] | undefined): string =>
  (pendientes ?? []).map(({ tipo }) => TITULOS_DE_AUTORIZACION[tipo]).join(', ');

export const estaPendiente = (
  descuento: Pick<Descuento, 'solicitudesPendientes'>,
  ...tipos: SolicitudPendiente['tipo'][]
): boolean => (descuento.solicitudesPendientes ?? []).some(({ tipo }) => tipos.includes(tipo));
