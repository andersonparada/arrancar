import { formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import { formatearNumeroDeComprobante } from '../comunes/numero-de-comprobante';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Transferencia } from '../../servicios/transferencias.api';

/** El título de la tarjeta: cuenta de origen → cuenta de destino. */
export const tituloDeTransferencia = (transferencia: Transferencia): string =>
  `${formatearTexto(transferencia.cuentaOrigenNombre)} → ${formatearTexto(transferencia.cuentaDestinoNombre)}`;

/** Entre monedas distintas: lo que sale, lo que entra y el diferencial cambiario; si no, el monto. */
function detallesDeMontos(transferencia: Transferencia): DetalleDeRegistro[] {
  const { monedaOrigen, monedaDestino } = transferencia;
  if (monedaOrigen === monedaDestino)
    return [{ etiqueta: 'Monto', valor: formatearMonto(transferencia.monto, monedaOrigen) }];
  return [
    { etiqueta: 'Sale', valor: formatearMonto(transferencia.monto, monedaOrigen) },
    { etiqueta: 'Entra', valor: formatearMonto(transferencia.montoDestino, monedaDestino) },
    { etiqueta: 'Diferencial cambiario', valor: formatearMonto(transferencia.diferencialEnQuetzales) },
  ];
}

/** Lo que muestra la tarjeta de la transferencia; el monto va aparte, destacado. */
export function detallesDeTransferencia(transferencia: Transferencia): DetalleDeRegistro[] {
  const numero = formatearNumeroDeComprobante(transferencia);
  const detalles: DetalleDeRegistro[] = [
    ...(numero ? [{ etiqueta: 'No.', valor: numero }] : []),
    { etiqueta: 'Fecha', valor: formatearFecha(transferencia.fecha) },
    ...detallesDeMontos(transferencia),
    { etiqueta: 'Referencia', valor: formatearTexto(transferencia.referencia) },
  ];
  if (transferencia.observaciones) detalles.push({ etiqueta: 'Observaciones', valor: transferencia.observaciones });
  if (transferencia.anuladaEn) {
    detalles.push({ etiqueta: 'Motivo de anulación', valor: formatearTexto(transferencia.motivoDeAnulacion) });
  }
  return detalles;
}
