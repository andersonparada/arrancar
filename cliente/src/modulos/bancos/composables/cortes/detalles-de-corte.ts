import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CorteDeTarjeta } from '../../servicios/cortes-de-tarjeta.api';

/** El título de la tarjeta de un corte. */
export const tituloDeCorte = (corte: Pick<CorteDeTarjeta, 'fechaDeCorte'>): string =>
  `Corte del ${formatearFecha(corte.fechaDeCorte)}`;

/** Lo que muestra la tarjeta de un corte: lo que se debe, lo que se puede pagar y hasta cuándo. */
export function detallesDeCorte(corte: CorteDeTarjeta): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Saldo por pagar', valor: formatearMonto(corte.saldoAlCorte) },
    { etiqueta: 'Fecha límite de pago', valor: formatearFecha(corte.fechaLimiteDePago) },
  ];
  if (corte.pagoMinimo !== null) detalles.push({ etiqueta: 'Pago mínimo', valor: formatearMonto(corte.pagoMinimo) });
  if (corte.pagoDeContado !== null) {
    detalles.push({ etiqueta: 'Pago de contado', valor: formatearMonto(corte.pagoDeContado) });
  }
  if (corte.observaciones) detalles.push({ etiqueta: 'Observaciones', valor: corte.observaciones, largo: true });
  return detalles;
}

/** Lo que dice la confirmación antes de iniciar la conciliación de un corte: qué se concilia y contra qué. */
export function textoDeConfirmacionDeCorte(corte: Pick<CorteDeTarjeta, 'fechaDeCorte' | 'saldoAlCorte'>): string {
  return (
    `Se concilia el corte del ${formatearFecha(corte.fechaDeCorte)}, con saldo por pagar de ` +
    `${formatearMonto(corte.saldoAlCorte)} según el emisor. Entran los documentos hasta esa fecha. ` +
    'Si el saldo no coincide con su estado de cuenta, corrija el corte antes de seguir.'
  );
}
