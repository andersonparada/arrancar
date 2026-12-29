import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DepositoConRecibos, ReciboPendiente } from '../../servicios/tipos-de-depositos';
import type { ContextoDelDeposito, CuentasDelDeposito } from './cuentas-del-deposito';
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

/** Lo sin recibo escrito, en centavos; vacío es cero y un negativo o una cifra mal escrita, nulo. */
const escritoSinRecibo = (texto: string): number | null =>
  texto.trim().startsWith('-') ? null : aCentavos(texto.trim() || '0');

/**
 * Al cambiar lo sin recibo, el «Monto depositado» que venía del depósito se mueve en la misma cantidad; si no, se
 * guardaría el monto viejo sin notarlo. Un monto que la persona escribió (distinto del `propuesto`) no se toca: nulo.
 */
export function montoQueSigue(
  deposito: DepositoConRecibos,
  { montoSinRecibo, montoDepositado }: EdicionDeDeposito,
  propuesto: string,
): string | null {
  const ahora = escritoSinRecibo(montoSinRecibo);
  if (montoDepositado !== propuesto || ahora === null) return null;
  const antes = escritoSinRecibo(sinReciboDelDeposito(deposito).montoSinRecibo) ?? 0;
  const monto = (aCentavos(deposito.montoDepositado) ?? 0) + ahora - antes;
  // Sin nada que depositar, el campo queda vacío: se deposita el total.
  return monto > 0 ? centavosATexto(monto) : '';
}

const enQuetzales = (centavos: number) => formatearMonto(centavosATexto(centavos));

/**
 * El aviso de que la corrección, como está, quita o achica el faltante anotado: pasa al bajar lo sin recibo, porque lo
 * depositado deja de quedar por debajo del total. Solo avisa: corregir un faltante mal anotado es válido.
 */
export function avisoDeFaltanteQueSeQuita(deposito: DepositoConRecibos, calculo: CuentasDelDeposito): string | null {
  const { depositadoCentavos, diferenciaCentavos, montoNoPositivo, totalCentavos } = calculo;
  if (!deposito.diferencia.startsWith('-') || depositadoCentavos === null) return null;
  if (montoNoPositivo || totalCentavos <= 0) return null;
  const anotado = aCentavos(deposito.diferencia.slice(1)) ?? 0;
  const queda = Math.max(0, -diferenciaCentavos);
  if (queda >= anotado) return null;
  const como = queda === 0 ? 'ya no queda anotado' : `queda en ${enQuetzales(queda)}`;
  return (
    `Este depósito tenía anotado un faltante de ${enQuetzales(anotado)} y, como está ahora, ${como}. ` +
    'Si ese dinero sí faltó, deje el dinero sin recibo como estaba, escriba en «Monto depositado» lo que dice la ' +
    'boleta y elija «Falta dinero».'
  );
}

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
