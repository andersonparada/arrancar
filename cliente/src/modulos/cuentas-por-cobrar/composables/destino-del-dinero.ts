/** Qué pasó con cada pago de una venta anulada, sin Vue. Lo que no se guardó, no se escribe. */
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { NumeroDeTurno, PagoDeVenta, Venta } from '../servicios/ventas.api';

const elTurno = ({ numero, anioDeNumero }: NumeroDeTurno): string => `Turno ${numero}/${anioDeNumero}`;

const conReferencia = (texto: string, referencia: string | null | undefined): string =>
  referencia ? `${texto}, referencia ${referencia}` : texto;

const elDia = (fecha: string | null): string => (fecha ? ` el ${formatearFecha(fecha)}` : '');

/** De la venta directa: a quién se le devolvió. */
function devueltoEnLaDirecta(pago: PagoDeVenta, fecha: string | null): string {
  const aQuien = pago.recibioLaDevolucion ? ` a ${pago.recibioLaDevolucion}` : '';
  return conReferencia(`Devuelto${elDia(fecha)}${aQuien}`, pago.referenciaDeDevolucion);
}

/**
 * Lo que pasó con un pago al anular su venta: devuelto desde otro turno, anulado porque su turno seguía abierto, o
 * devuelto en la venta directa. El de un cheque rechazado nunca entró. Vacío si no se sabe.
 */
export function destinoDelPago(pago: PagoDeVenta, { fechaDeAnulacion }: Pick<Venta, 'fechaDeAnulacion'>): string {
  const { devuelto, turno, vigente } = pago;
  if (pago.chequeRechazado) return 'Cheque rechazado: no se devuelve';
  if (devuelto) {
    const texto = `Devuelto${elDia(devuelto.fecha)} en el ${elTurno(devuelto.turno)}`;
    return conReferencia(texto, devuelto.referencia);
  }
  if (vigente) return '';
  if (turno) return `Anulado${elDia(fechaDeAnulacion)}: ya no cuenta en el ${elTurno(turno)}`;
  return devueltoEnLaDirecta(pago, fechaDeAnulacion);
}
