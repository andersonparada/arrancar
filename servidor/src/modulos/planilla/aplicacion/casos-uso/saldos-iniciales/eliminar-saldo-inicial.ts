import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  exigirCargaAbierta,
  RECURSO_DE_SALDOS_INICIALES,
  saldoInicialExistente,
  type DependenciasDeSaldosIniciales,
} from './dependencias-de-saldos-iniciales.js';

export class EliminarSaldoInicial {
  constructor(private readonly dependencias: DependenciasDeSaldosIniciales) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws SaldoInicialSinFechaDeInicio o CargaInicialCerrada si la carga no está abierta.
   * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
   */
  ejecutar(operador: Operador, saldoId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, cargaInicial, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirCargaAbierta(cargaInicial, operador);
      const saldo = await saldoInicialExistente(repositorio, saldoId);
      const anterior = await consultas.obtener(saldoId);
      await repositorio.eliminar(saldo);
      await auditoria.registrar({
        recurso: RECURSO_DE_SALDOS_INICIALES,
        registroId: saldoId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
