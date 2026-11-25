import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { SolicitudConAccionesDto } from '../../dto/solicitud-detallada.dto.js';
import { solicitudBloqueada, type DependenciasDeReferencia } from './dependencias-de-resolucion.js';
import { fichaDeSolicitud, type PedidoSobreUnaSolicitud } from './ficha-de-solicitud.js';

export interface PedidoDeReferencia extends PedidoSobreUnaSolicitud {
  referencia: string;
}

/** La referencia que había y cómo estaba el registro, para auditar solo si se cambió una que ya existía. */
interface Anterior {
  referencia: string | null;
}

/**
 * «Registrar la referencia del banco» de una nota de débito o una transferencia aprobada (A-4): la escribe en el
 * movimiento (o en la transferencia y sus dos notas) y anota quién y cuándo. Si no había referencia, no es una
 * corrección; si se cambia una que ya existía, queda en la auditoría `corregir`.
 */
export class RegistrarReferenciaDeEjecucion {
  constructor(private readonly dependencias: DependenciasDeReferencia) {}

  /**
   * @throws RecursoNoEncontrado si no existe.
   * @throws SolicitudNoAprobada, SolicitudSinReferenciaDelBanco o ReferenciaDelBancoInvalida.
   * @throws MovimientoAnulado, MovimientoYaRevertido o TransferenciaAnulada si lo aprobado ya se anuló.
   */
  ejecutar(pedido: PedidoDeReferencia): Promise<SolicitudConAccionesDto> {
    const { operador, solicitudId } = pedido;
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const solicitud = await solicitudBloqueada(repositorio, solicitudId);
      const referencia = solicitud.registrarReferencia(operador.usuarioId, pedido.referencia);
      const { movimientoId, transferenciaId } = solicitud.instantanea();
      if (movimientoId) await this.enLaNota(movimientoId, referencia);
      else if (transferenciaId) await this.enLaTransferencia(transferenciaId, referencia);
      await repositorio.guardar(solicitud);
      return fichaDeSolicitud(consultas, solicitudId, pedido);
    });
  }

  private async enLaNota(movimientoId: string, referencia: string): Promise<void> {
    const { repositorioMovimientos, consultasMovimientos } = this.dependencias;
    const movimiento = await repositorioMovimientos.bloquear(Identificador.desde(movimientoId));
    if (!movimiento) throw new RecursoNoEncontrado('El movimiento');
    const anterior = await consultasMovimientos.obtener(movimientoId);
    movimiento.fijarReferenciaDelBanco(referencia);
    await repositorioMovimientos.guardar(movimiento);
    await this.auditarSiCambio('bancos.movimientos', movimientoId, { anterior, nueva: referencia });
  }

  private async enLaTransferencia(transferenciaId: string, referencia: string): Promise<void> {
    const { repositorioTransferencias, consultasTransferencias } = this.dependencias;
    const transferencia = await repositorioTransferencias.buscar(Identificador.desde(transferenciaId));
    if (!transferencia) throw new RecursoNoEncontrado('La transferencia');
    const anterior = await consultasTransferencias.obtener(transferenciaId);
    transferencia.fijarReferenciaDelBanco(referencia);
    await repositorioTransferencias.guardar(transferencia);
    for (const notaId of [anterior.movimientoOrigenId, anterior.movimientoDestinoId]) {
      await this.fijarEnLaNotaDeLaTransferencia(notaId, referencia);
    }
    await this.auditarSiCambio('bancos.transferencias', transferenciaId, { anterior, nueva: referencia });
  }

  private async fijarEnLaNotaDeLaTransferencia(notaId: string, referencia: string): Promise<void> {
    const { repositorioMovimientos } = this.dependencias;
    const nota = await repositorioMovimientos.bloquear(Identificador.desde(notaId));
    if (!nota) throw new RecursoNoEncontrado('El movimiento');
    nota.fijarReferenciaDelBanco(referencia);
    await repositorioMovimientos.guardar(nota);
  }

  private async auditarSiCambio(
    recurso: string,
    registroId: string,
    { anterior, nueva }: { anterior: Anterior; nueva: string },
  ): Promise<void> {
    const habia = anterior.referencia?.trim();
    if (!habia || habia === nueva) return;
    await this.dependencias.auditoria.registrar({ recurso, registroId, accion: 'corregir', anterior });
  }
}
