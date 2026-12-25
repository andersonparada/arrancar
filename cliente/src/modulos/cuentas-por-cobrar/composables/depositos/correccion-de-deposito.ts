import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { DepositoConRecibos, ReciboPendiente } from '../../servicios/tipos-de-depositos';
import type { ContextoDelDeposito } from './cuentas-del-deposito';
import { edicionInicialDeDeposito, erroresDelDeposito, type EdicionDeDeposito } from './edicion-de-deposito';

/** Lo sin recibo del depósito: lo positivo va al campo; lo negativo es lo que no iba de sus recibos. */
function sinReciboDelDeposito({ montoSinRecibo }: DepositoConRecibos) {
  const negativo = montoSinRecibo.startsWith('-');
  return {
    montoSinRecibo: !negativo && /[1-9]/.test(montoSinRecibo) ? montoSinRecibo : '',
    yaNoIbaCentavos: negativo ? -(aCentavos(montoSinRecibo.slice(1)) ?? 0) : 0,
  };
}

/** La edición con lo que hoy dice el depósito: corregir es cambiar solo lo que estaba mal. */
export const edicionParaCorregir = (deposito: DepositoConRecibos): EdicionDeDeposito => ({
  ...edicionInicialDeDeposito(),
  ...sinReciboDelDeposito(deposito),
  // Con sobrante o faltante anotado, el total es el que ya tenía.
  eleccionDelResto: /[1-9]/.test(deposito.diferencia) ? 'falta' : 'sigue_guardado',
  cobroIds: deposito.cobroIds,
  cuentaBancariaId: deposito.cuentaBancariaId,
  fecha: deposito.fecha,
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

export function erroresDeLaCorreccion(
  edicion: EdicionDeDeposito,
  contexto: ContextoDelDeposito,
): Record<string, string> {
  const errores = erroresDelDeposito(edicion, contexto);
  if (!edicion.motivoDeCorreccion.trim()) errores.motivoDeCorreccion = 'Escriba qué estaba mal.';
  return errores;
}
