import { anioConNumero } from '@/modulos/core/utilidades/numero-con-anio';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Perdida } from '../../servicios/perdidas.api';
import { CAUSAS_DE_PERDIDA, SOPORTES_DE_PERDIDA } from './opciones-de-perdida';

/** El número que ve el operador: «2026-2» para la pérdida 2 del año. */
export const numeroDePerdida = (perdida: Pick<Perdida, 'anio' | 'numero'>): string =>
  anioConNumero(perdida.anio, perdida.numero);

/** El título de la tarjeta: la causa y el número. */
export const tituloDePerdida = (perdida: Perdida): string =>
  `${CAUSAS_DE_PERDIDA[perdida.causa]} ${numeroDePerdida(perdida)}`;

/** Lo que se perdió: el monto si el servidor lo mandó y, si no, el porcentaje. */
export function loPerdido(perdida: Perdida): string | null {
  if (perdida.monto !== null) return formatearMonto(perdida.monto);
  return perdida.porcentaje !== null ? `${perdida.porcentaje} % del costo del ciclo` : null;
}

/** Lo que muestra la tarjeta. */
export function resumenDePerdida(perdida: Perdida): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Ciclo', valor: perdida.cicloCodigo },
    { etiqueta: 'Fecha', valor: formatearFecha(perdida.fecha) },
    { etiqueta: 'Parcelas', valor: perdida.parcelas.map(({ parcelaCodigo }) => parcelaCodigo).join(', '), largo: true },
    { etiqueta: 'Soporte', valor: SOPORTES_DE_PERDIDA[perdida.soporte] },
  ];
  detalles.push({ etiqueta: 'Documento escaneado', valor: perdida.tieneActa ? 'Sí' : 'No' });
  const perdido = loPerdido(perdida);
  if (perdido) detalles.push({ etiqueta: 'Perdido', valor: perdido });
  if (perdida.detalle) detalles.push({ etiqueta: 'Qué pasó', valor: perdida.detalle, largo: true });
  if (perdida.estado === 'anulada')
    detalles.push({ etiqueta: 'Motivo de la anulación', valor: perdida.motivoDeAnulacion ?? '—', largo: true });
  return detalles;
}

/** Lo que se le dice al operador antes de anular: qué pasa con el costo que se había dado de baja. */
export function resumenDeAnulacionDePerdida(perdida: Perdida): string {
  const perdido = loPerdido(perdida);
  return (
    `La pérdida ${numeroDePerdida(perdida)} del ${formatearFecha(perdida.fecha)}` +
    `${perdido ? ` (${perdido})` : ''} queda anulada: el costo que se había dado de baja vuelve al ciclo. ` +
    'No se borra: sigue en el historial con su motivo' +
    `${perdida.tieneActa ? ' y su documento escaneado' : ''}.`
  );
}
