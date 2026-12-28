import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  exigirPendientesConfirmados,
  separarConfirmaciones,
} from '../../../dominio/confirmacion-de-pendientes-en-cero.js';
import { exigirDiasSuspendidosPosibles } from '../../../dominio/dias-suspendidos-del-saldo.js';
import type { DatosConConfirmaciones, SaldoInicialDto } from '../../dto/saldo-inicial.dto.js';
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
   * @throws PendienteEnCeroSinConfirmar si un pendiente del período anterior es Q0 y no se confirmó.
   */
  ejecutar(operador: Operador, entrada: { saldoId: string; datos: DatosConConfirmaciones }): Promise<SaldoInicialDto> {
    const { unidadDeTrabajo, repositorio, consultas, cargaInicial, auditoria } = this.dependencias;
    const { datos, confirmaciones } = separarConfirmaciones(entrada.datos);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirPendientesConfirmados(datos, confirmaciones);
      await exigirCargaAbierta(cargaInicial, operador);
      const saldo = await saldoInicialExistente(repositorio, entrada.saldoId);
      const anterior = await consultas.obtener(entrada.saldoId);
      exigirDiasSuspendidosPosibles(datos, anterior);
      saldo.cambiarDatos(datos);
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
