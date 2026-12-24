import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DepositoDeEfectivo } from '../../../dominio/cobros/deposito-de-efectivo.js';
import { datosDeDepositoDto } from '../../dto/deposito-de-efectivo.dto.js';
import { RECURSO_DE_DEPOSITOS, type DependenciasDeDepositar } from './dependencias-de-depositos.js';

export interface ReversaDeDeposito {
  deposito: DepositoDeEfectivo;
  motivo: string;
  /** Al corregir: el día que Bancos debe usar; sin ella se pide hoy y decide Bancos. */
  fechaExacta?: string;
}

/** Anula el depósito en los dos lados: el inverso en Bancos, los recibos a pendientes y su rastro. */
export async function revertirElDeposito(
  { depositos, banco, auditoria, reloj }: DependenciasDeDepositar,
  operador: Operador,
  { deposito, motivo, fechaExacta }: ReversaDeDeposito,
): Promise<void> {
  const { id, movimientoId } = deposito;
  const hoy = await reloj.hoy(operador);
  await auditoria.registrar({
    ...{ recurso: RECURSO_DE_DEPOSITOS, registroId: id, accion: 'anular', motivo },
    anterior: datosDeDepositoDto(deposito),
  });
  const { fecha: fechaDeReversa } = await banco.anular(operador, {
    ...{ depositoId: id, movimientoId, motivo, fecha: fechaExacta ?? hoy },
    ...(fechaExacta && { fechaExacta: true as const }),
  });
  await depositos.soltarRecibos(id);
  await depositos.marcarAnulado(id, { fecha: hoy, fechaDeReversa, motivo });
}
