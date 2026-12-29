import { CobroConDevoluciones, CobroDepositado } from '../../../dominio/errores-de-saldos.js';
import type { PiezasParaAnularUnRecibo } from './anular-un-recibo.js';

/**
 * Bloquea, en orden de id, los cargos que esos recibos abonan: quien esté pagando o moviendo uno termina antes de que la
 * anulación mire qué cuelga de él. Orden del módulo: funciones, venta, recibos, cargos, turno, crédito del cliente.
 */
export async function bloquearCargosDe(
  piezas: Pick<PiezasParaAnularUnRecibo, 'anulaciones' | 'documentos'>,
  cobroIds: readonly string[],
  otros: readonly string[] = [],
): Promise<void> {
  const cargos = new Set(otros);
  for (const cobroId of cobroIds) {
    const lineas = [
      ...(await piezas.anulaciones.aplicacionesVigentes(cobroId)),
      ...(await piezas.anulaciones.retencionesVigentes(cobroId)),
    ];
    lineas.forEach(({ cargoId }) => cargos.add(cargoId));
  }
  for (const cargoId of [...cargos].sort()) await piezas.documentos.buscarPorId(cargoId, true);
}

/**
 * No se anula un recibo del que ya se devolvió dinero o cuyo efectivo ya se depositó: primero se deshace eso.
 * @throws CobroConDevoluciones o CobroDepositado
 */
export async function exigirDineroSinMover(
  piezas: PiezasParaAnularUnRecibo,
  cobroIds: readonly string[],
): Promise<void> {
  for (const cobroId of cobroIds) {
    if (await piezas.devoluciones.tieneVigentesDelCobro(cobroId)) throw new CobroConDevoluciones();
    const cobro = await piezas.saldos.bloquear(cobroId);
    if (cobro && cobro.depositoDeEfectivoId !== null) throw new CobroDepositado();
  }
}
