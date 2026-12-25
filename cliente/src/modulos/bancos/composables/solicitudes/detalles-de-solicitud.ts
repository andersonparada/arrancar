import { ETIQUETA_DE_TERCERO } from '../comunes/tercero-del-movimiento';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import {
  formatearFecha,
  formatearCantidad,
  formatearFechaHora,
  formatearMonto,
  formatearTexto,
} from '@/modulos/core/utilidades/formato';
import { formatearNumeroDeComprobante } from '../comunes/numero-de-comprobante';
import type { EstadoDeSolicitud, Solicitud, TipoDeSolicitud } from '../../servicios/solicitudes.api';

/** Una solicitud con la moneda de su cuenta (el servidor no la manda; sale del catálogo de cuentas). */
export type SolicitudConMoneda = Solicitud & { moneda?: string };

/** El monto con su moneda; si no se conoce (sin permiso para ver las cuentas) va sin símbolo, nunca como quetzales. */
export const montoDeSolicitud = (solicitud: SolicitudConMoneda): string =>
  solicitud.moneda
    ? formatearMonto(solicitud.monto, solicitud.moneda)
    : `${formatearCantidad(solicitud.monto, undefined, 2)} (moneda no disponible)`;

export const NOMBRE_DE_TIPO: Record<TipoDeSolicitud, string> = {
  cheque: 'Cheque',
  nota_de_debito: 'Nota de débito',
  transferencia: 'Transferencia',
};

export const NOMBRE_DE_ESTADO: Record<EstadoDeSolicitud, string> = {
  solicitada: 'Pendiente',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
  cancelada: 'Cancelada',
};

/** El título de la tarjeta: qué se pide y a quién (o entre qué cuentas). */
export function tituloDeSolicitud(solicitud: Solicitud): string {
  const tipo = NOMBRE_DE_TIPO[solicitud.tipo];
  if (solicitud.tipo === 'transferencia') {
    return `${tipo}: ${formatearTexto(solicitud.cuentaBancariaNombre)} → ${formatearTexto(solicitud.cuentaDestinoNombre)}`;
  }
  return `${tipo} a ${formatearTexto(solicitud.beneficiario)}`;
}

/** «1 de 2»: las aprobaciones que lleva y las que necesita. */
export const avanceDeAprobaciones = (solicitud: Solicitud): string =>
  `${solicitud.aprobaciones.length} de ${solicitud.aprobacionesRequeridas}`;

/** La marca junto al título: el estado, y mientras está pendiente cuántas aprobaciones lleva. */
export function insigniaDeSolicitud(solicitud: Solicitud): string {
  if (solicitud.estado !== 'solicitada') return NOMBRE_DE_ESTADO[solicitud.estado];
  return `Pendiente ${avanceDeAprobaciones(solicitud)}`;
}

/** Lo que se ve en la lista: lo necesario para decidir sin abrir nada. */
export function detallesDeSolicitud(solicitud: Solicitud): DetalleDeRegistro[] {
  const numero = formatearNumeroDeComprobante(solicitud);
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Solicitud', valor: `No. ${numero ?? ''}` },
    { etiqueta: 'Fecha', valor: formatearFecha(solicitud.fecha) },
    {
      etiqueta: solicitud.tipo === 'transferencia' ? 'Desde' : 'Cuenta',
      valor: formatearTexto(solicitud.cuentaBancariaNombre),
    },
    { etiqueta: 'La pidió', valor: formatearTexto(solicitud.solicitadaPorNombre) },
  ];
  if (solicitud.estado === 'solicitada') {
    detalles.push({
      etiqueta: 'Acumulado del beneficiario (en quetzales)',
      valor: formatearMonto(solicitud.acumuladoAlSolicitar),
    });
  }
  if (solicitud.motivo) detalles.push({ etiqueta: 'Motivo', valor: solicitud.motivo, largo: true });
  if (solicitud.ejecutadaEn)
    detalles.push({
      etiqueta: 'Referencia del banco',
      valor: `Registrada el ${formatearFechaHora(solicitud.ejecutadaEn)}`,
    });
  return detalles;
}

/** El equivalente en quetzales, solo si la cuenta es de otra moneda: con él se compara el umbral de aprobación. */
function equivalenteEnQuetzales(solicitud: SolicitudConMoneda): DetalleDeRegistro[] {
  if (!solicitud.moneda || solicitud.moneda === 'GTQ') return [];
  return [{ etiqueta: 'Equivalente en quetzales', valor: formatearMonto(solicitud.montoEnQuetzales) }];
}

/** La ficha completa de la solicitud, con su historia. */
export function detallesDeLaFicha(solicitud: SolicitudConMoneda): DetalleDeRegistro[] {
  const base = detallesDeSolicitud(solicitud);
  const resto: DetalleDeRegistro[] = [
    { etiqueta: 'Monto', valor: montoDeSolicitud(solicitud) },
    ...equivalenteEnQuetzales(solicitud),
    { etiqueta: 'Pedida el', valor: formatearFechaHora(solicitud.solicitadaEn) },
    { etiqueta: 'Aprobaciones', valor: avanceDeAprobaciones(solicitud) },
    ...solicitud.aprobaciones.map((a) => ({
      etiqueta: 'Aprobó',
      valor: `${a.usuarioNombre}, ${formatearFechaHora(a.aprobadaEn)}`,
    })),
  ];
  if (solicitud.conceptoNombre) resto.push({ etiqueta: 'Concepto', valor: solicitud.conceptoNombre });
  if (solicitud.terceroNombre) resto.push({ etiqueta: ETIQUETA_DE_TERCERO, valor: solicitud.terceroNombre });
  if (solicitud.resueltaPorNombre && solicitud.resueltaEn && solicitud.estado !== 'aprobada') {
    resto.push({
      etiqueta: `${NOMBRE_DE_ESTADO[solicitud.estado]} por`,
      valor: `${solicitud.resueltaPorNombre}, ${formatearFechaHora(solicitud.resueltaEn)}`,
    });
  }
  if (solicitud.movimientoAnulado) resto.push({ etiqueta: 'Movimiento', valor: 'Movimiento anulado' });
  if (solicitud.observaciones) resto.push({ etiqueta: 'Observaciones', valor: solicitud.observaciones, largo: true });
  return [...base, ...resto];
}

/** Lo que pasa al aprobar, para el resumen de la confirmación: si es la última aprobación, se registra el pago. */
export function resumenDeAprobar(solicitud: SolicitudConMoneda): string {
  const monto = montoDeSolicitud(solicitud);
  const que = `${tituloDeSolicitud(solicitud)} por ${monto}, pedida por ${solicitud.solicitadaPorNombre}`;
  const faltan = solicitud.aprobacionesRequeridas - solicitud.aprobaciones.length;
  if (faltan > 1)
    return `${que}. Con su aprobación faltará la de ${faltan - 1} persona${faltan - 1 === 1 ? '' : 's'} más; todavía no se registrará.`;
  if (solicitud.tipo === 'cheque')
    return `${que}. Es la última aprobación: se emitirá el cheque con el siguiente número de la chequera.`;
  return `${que}. Es la última aprobación: se registrará el movimiento; después falta anotar la referencia del banco.`;
}

/** Lo que dice el aviso de éxito al aprobar. */
export function textoDeAprobada(solicitud: Solicitud): string {
  const numero = formatearNumeroDeComprobante(solicitud) ?? '';
  if (solicitud.estado === 'aprobada') return `Solicitud ${numero} aprobada: el pago quedó registrado.`;
  return `Su aprobación quedó registrada (${avanceDeAprobaciones(solicitud)}).`;
}
