import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DebitoDelRechazo } from '../../../dominio/cobros/cheque-rechazado.js';
import type { Cobro } from '../../../dominio/cobros/cobro.js';
import type { BancoDelRechazo } from '../../puertos/puertos-de-rechazos.js';

export interface ChequePorDebitar {
  debito: DebitoDelRechazo;
  /** Los recibos del cheque; el primero es el que se pidió rechazar. */
  recibos: readonly [Cobro, ...Cobro[]];
  fecha: string;
  clienteNombre: string;
}

/**
 * Registra en Bancos el débito del cheque rechazado, por el total de sus recibos, y devuelve el movimiento; `null` si
 * el banco no lo debitó.
 * @throws RecursoNoEncontrado, BancosNoDisponible
 */
export async function debitarElCheque(
  operador: Operador,
  banco: BancoDelRechazo,
  { debito, recibos, fecha, clienteNombre }: ChequePorDebitar,
): Promise<string | null> {
  if (debito.tipo === 'sin_debito') return null;
  const [pedido] = recibos;
  const cuentaBancariaId =
    debito.tipo === 'de_la_cuenta' ? debito.cuentaBancariaId : await banco.cuentaDelMovimiento(debito.movimientoId);
  if (cuentaBancariaId === null) throw new RecursoNoEncontrado('El movimiento del cobro');
  const { movimientoId } = await banco.registrarDebito(operador, {
    cobroId: pedido.id,
    cuentaBancariaId,
    fecha,
    montoCentavos: recibos.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0),
    beneficiario: clienteNombre,
    referencia: pedido.referencia ?? pedido.numeroImpreso,
  });
  return movimientoId;
}
