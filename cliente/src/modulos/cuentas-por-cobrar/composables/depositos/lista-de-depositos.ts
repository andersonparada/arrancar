import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DepositoDeEfectivo } from '../../servicios/tipos-de-depositos';
import { NOMBRES_DE_ESTADO_DE_DEPOSITO } from '../../textos-de-depositos';

export const DEPOSITOS_POR_PAGINA = 50;

/** El título de la tarjeta: la fecha y la boleta, si la tiene. */
export const tituloDelDeposito = (deposito: Pick<DepositoDeEfectivo, 'fecha' | 'referencia'>): string =>
  deposito.referencia
    ? `Depósito del ${formatearFecha(deposito.fecha)} · ${deposito.referencia}`
    : `Depósito del ${formatearFecha(deposito.fecha)}`;

/** Los datos de la tarjeta; la diferencia solo sale si la hubo (con su motivo). */
export function detallesDelDeposito(deposito: DepositoDeEfectivo): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Cuenta', valor: deposito.cuentaBancariaNombre },
    { etiqueta: 'Depositado', valor: formatearMonto(deposito.montoDepositado) },
    { etiqueta: 'Recibos', valor: formatearMonto(deposito.totalDeRecibos) },
  ];
  if ((aCentavos(deposito.diferencia) ?? 0) !== 0) {
    detalles.push({ etiqueta: 'Diferencia', valor: formatearMonto(deposito.diferencia) });
    detalles.push({ etiqueta: 'Motivo', valor: deposito.motivoDeDiferencia ?? '', largo: true });
  }
  if (deposito.estado === 'anulado') {
    detalles.push({ etiqueta: 'Motivo de la anulación', valor: deposito.motivoDeAnulacion ?? '', largo: true });
  }
  return detalles;
}

/** La marca de la tarjeta: solo el depósito anulado. */
export const marcaDelDeposito = (deposito: Pick<DepositoDeEfectivo, 'estado'>): string | undefined =>
  deposito.estado === 'vigente' ? undefined : NOMBRES_DE_ESTADO_DE_DEPOSITO[deposito.estado];
