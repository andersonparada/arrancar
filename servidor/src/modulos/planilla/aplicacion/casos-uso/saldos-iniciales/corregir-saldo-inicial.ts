import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeSaldoInicial } from '../../../dominio/saldo-inicial.js';
import type { SaldoInicialDto } from '../../dto/saldo-inicial.dto.js';
import {
  exigirCargaAbierta,
  RECURSO_DE_SALDOS_INICIALES,
  saldoInicialExistente,
  type DependenciasDeSaldosIniciales,
} from './dependencias-de-saldos-iniciales.js';

export class CorregirSaldoInicial {
  constructor(private readonly dependencias: DependenciasDeSaldosIniciales) {}

  /**
   * Cambia los montos del saldo; la persona y la relación no cambian (se elimina y se carga otro). Queda en la auditoría
   * con cómo estaba.
   * @throws SaldoInicialSinFechaDeInicio o CargaInicialCerrada si la carga no está abierta.
   * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
   * @throws SaldoInicialInvalido si algún monto es negativo.
   */
  ejecutar(operador: Operador, entrada: { saldoId: string; datos: DatosDeSaldoInicial }): Promise<SaldoInicialDto> {
    const { unidadDeTrabajo, repositorio, consultas, cargaInicial, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirCargaAbierta(cargaInicial, operador);
      const saldo = await saldoInicialExistente(repositorio, entrada.saldoId);
      const anterior = await consultas.obtener(entrada.saldoId);
      saldo.cambiarDatos(entrada.datos);
      await repositorio.guardar(saldo);
      await auditoria.registrar({
        recurso: RECURSO_DE_SALDOS_INICIALES,
        registroId: entrada.saldoId,
        accion: 'corregir',
        anterior,
      });
      return consultas.obtener(entrada.saldoId);
    });
  }
}
