import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirMotivo } from '../../../dominio/motivo.js';
import type { SolicitudDeMotivo } from '../../dto/movimiento.dto.js';
import {
  RECURSO_DE_MOVIMIENTOS,
  type DependenciasDeMovimientos,
} from '../../apoyo/movimientos/dependencias-de-movimientos.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export class AnularMovimiento extends CasoDeUsoConFuncion<
  { movimientoId: string; solicitud: SolicitudDeMotivo },
  void
> {
  readonly requisito = requiere('caja');

  constructor(private readonly dependencias: DependenciasDeMovimientos) {
    super(dependencias.guardia);
  }

  /**
   * Anula un movimiento mientras su turno siga abierto, y deja en la auditoría cómo estaba y el motivo, en la misma
   * transacción. El movimiento se conserva (queda anulado).
   * @throws RecursoNoEncontrado si no existe o el operador no ve su caja. @throws MotivoObligatorio.
   * @throws TurnoNoAbierto si su turno ya cerró.
   * @throws MovimientoYaAnulado, MovimientoNoSeAnula (depósitos, traslados, compras y lo que nació de otro movimiento).
   */
  protected async correr(
    operador: Operador,
    { movimientoId, solicitud }: { movimientoId: string; solicitud: SolicitudDeMotivo },
  ): Promise<void> {
    const { movimientos, turnos, consultas, auditoria } = this.dependencias;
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
  }
}
