import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirMotivo } from '../../../dominio/motivo.js';
import type { SolicitudDeMotivo } from '../../dto/movimiento.dto.js';
import { RECURSO_DE_MOVIMIENTOS, type DependenciasDeMovimientos } from './dependencias-de-movimientos.js';

export class AnularMovimiento {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  /**
   * Anula un movimiento mientras su turno siga abierto, y deja en la auditoría cómo estaba y el motivo, en la misma
   * transacción. El movimiento se conserva (queda anulado).
   * @throws RecursoNoEncontrado si no existe o el operador no ve su caja. @throws MotivoObligatorio.
   * @throws TurnoNoAbierto si su turno ya cerró.
   * @throws MovimientoYaAnulado, MovimientoNoSeAnula (depósitos, traslados, compras y lo que nació de otro movimiento).
   */
  ejecutar(operador: Operador, movimientoId: string, solicitud: SolicitudDeMotivo): Promise<void> {
    const { unidadDeTrabajo, movimientos, turnos, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const motivo = exigirMotivo(solicitud.motivo);
      const movimiento = await movimientos.bloquear(movimientoId);
      if (!movimiento) throw new RecursoNoEncontrado('El movimiento');
      const turno = await turnos.bloquear(movimiento.instantanea().turnoId, 'compartir');
      turno?.exigirAbierto();
      const anterior = await consultas.obtener(movimientoId);
      movimiento.anular();
      await movimientos.guardarAnulacion(movimiento, { anuladoPor: operador.usuarioId, motivo });
      await auditoria.registrar({
        recurso: RECURSO_DE_MOVIMIENTOS,
        registroId: movimientoId,
        accion: 'anular',
        anterior,
        motivo,
      });
    });
  }
}
