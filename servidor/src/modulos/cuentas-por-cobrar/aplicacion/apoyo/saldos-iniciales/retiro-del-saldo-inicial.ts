import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SaldoInicialConMovimientos } from '../../../dominio/saldos-iniciales/errores.js';
import { saldoInicialDto } from '../../dto/saldo-inicial.dto.js';
import {
  exigirSaldoInicial,
  RECURSO_DE_SALDOS_INICIALES,
  type DependenciasDeSaldosIniciales,
} from './dependencias-de-saldos-iniciales.js';

export interface RetiroDeSaldoInicial {
  id: string;
  accion: 'corregir' | 'eliminar';
  motivo: string;
}

/**
 * Saca de la cartera un saldo inicial sin movimientos: lo anula (la base no deja borrar), deja la auditoría con lo que
 * era y, como nunca debió existir, no cuenta a ninguna fecha.
 * @throws RecursoNoEncontrado, SaldoInicialConMovimientos
 */
export async function retirarElSaldoInicial(
  dependencias: DependenciasDeSaldosIniciales,
  operador: Operador,
  { id, accion, motivo }: RetiroDeSaldoInicial,
): Promise<void> {
  const { saldosIniciales, auditoria } = dependencias;
  const fila = exigirSaldoInicial(await saldosIniciales.bloquear(id));
  if (await saldosIniciales.tieneMovimientos(id)) throw new SaldoInicialConMovimientos();
  const anterior = saldoInicialDto(fila);
  await auditoria.registrar({ recurso: RECURSO_DE_SALDOS_INICIALES, registroId: id, accion, anterior, motivo });
  await saldosIniciales.anular(fila, { anuladoPor: operador.usuarioId, motivo });
}
