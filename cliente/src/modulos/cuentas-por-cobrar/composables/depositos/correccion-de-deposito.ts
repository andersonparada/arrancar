import type { DepositoConRecibos, ReciboPendiente } from '../../servicios/tipos-de-depositos';
import { edicionInicialDeDeposito, erroresDelDeposito, type EdicionDeDeposito } from './edicion-de-deposito';

/** La edición con lo que hoy dice el depósito: corregir es cambiar solo lo que estaba mal. */
export const edicionParaCorregir = (deposito: DepositoConRecibos): EdicionDeDeposito => ({
  ...edicionInicialDeDeposito(),
  cobroIds: deposito.cobroIds,
  cuentaBancariaId: deposito.cuentaBancariaId,
  fecha: deposito.fecha,
  montoSinRecibo: /[1-9]/.test(deposito.montoSinRecibo) ? deposito.montoSinRecibo : '',
  motivoDeExceso: deposito.motivoDeExceso ?? '',
  montoDepositado: deposito.montoDepositado,
  motivoDeDiferencia: deposito.motivoDeDiferencia ?? '',
  referencia: deposito.referencia ?? '',
});

/** Los recibos que se pueden marcar al corregir: los del depósito y los que siguen pendientes. */
export function recibosParaCorregir(
  deposito: DepositoConRecibos,
  pendientes: readonly ReciboPendiente[],
): ReciboPendiente[] {
  const propios = deposito.recibos.map((recibo): ReciboPendiente => ({
    ...recibo,
    registradoPor: null,
    dias: 0,
    tramo: 'hasta_2_dias',
  }));
  return [...propios, ...pendientes.filter(({ cobroId }) => !deposito.cobroIds.includes(cobroId))];
}

export function erroresDeLaCorreccion(edicion: EdicionDeDeposito, totalCentavos: number): Record<string, string> {
  const errores = erroresDelDeposito(edicion, totalCentavos);
  if (!edicion.motivoDeCorreccion.trim()) errores.motivoDeCorreccion = 'Escriba qué estaba mal.';
  return errores;
}
