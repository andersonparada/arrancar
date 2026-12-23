import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DestinoDeDocumentoDeVenta } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import {
  RetencionAnulada,
  RetencionAplicada,
  RetencionConConstancia,
} from '../../../dominio/retenciones/errores-de-retenciones.js';
import type { RetencionRecibida } from '../../../dominio/retenciones/retencion-recibida.js';
import { retencionADto, type RetencionRecibidaDto } from '../../dto/retenciones.dto.js';
import type { SolicitudDeBajaDeRetencion } from '../../dto/solicitud-de-retenciones.js';
import { motivoValido } from './ajustar-retencion.js';
import {
  RECURSO_DE_RETENCIONES,
  avisosDeLoQueVuelve,
  retencionBloqueada,
  revisarElPeriodoDeLaRetencion,
  type DependenciasDeRetenciones,
} from './dependencias-de-retenciones.js';

/**
 * Anula una retención por error (§7.5): sin constancia (se anula la constancia antes) y sin descontar en un cobro. La
 * cartera recibe el aviso `retencion_por_anular` antes de que cambie nada y puede rechazarlo. Con el control de
 * períodos encendido, la de un mes declarado no se anula. Auditoría `anular` con la retención como estaba.
 */
export class AnularRetencion {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /**
   * @throws RecursoNoEncontrado, RetencionAnulada, RetencionConConstancia, RetencionAplicada, MotivoDelAjusteObligatorio,
   *   PeriodoDeclarado, o el error de la cartera si rechaza la anulación.
   */
  ejecutar(
    operador: Operador,
    solicitud: SolicitudDeBajaDeRetencion,
  ): Promise<{ resultado: RetencionRecibidaDto; avisos: string[] }> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.anular(operador, solicitud));
  }

  private async anular(operador: Operador, solicitud: SolicitudDeBajaDeRetencion) {
    const { retenciones, auditoria } = this.dependencias;
    const retencion = await retencionBloqueada(retenciones, solicitud.retencionId);
    if (retencion.estado === 'anulada') throw new RetencionAnulada();
    if (retencion.constanciaId !== null) throw new RetencionConConstancia();
    if (retencion.descontadaEn !== null) throw new RetencionAplicada();
    const motivo = motivoValido(solicitud.motivo);
    const avisos = await revisarElPeriodoDeLaRetencion(this.dependencias, operador, retencion);
    await this.avisarALaCartera(operador, retencion, motivo);
    await retenciones.anular(retencion.id, { anuladoPor: operador.usuarioId, motivo });
    await auditoria.registrar({
      recurso: RECURSO_DE_RETENCIONES,
      registroId: retencion.id,
      accion: 'anular',
      anterior: retencionADto(retencion),
      motivo,
    });
    avisos.push(...(await avisosDeLoQueVuelve(this.dependencias.sinCartera, retencion.documentoId)));
    return { resultado: retencionADto({ ...retencion, estado: 'anulada' }), avisos };
  }

  /** La cartera que lleva la retención: la del documento o, si es de un saldo inicial, la de la cuenta si está activa. */
  private async destinoDe(operador: Operador, retencion: RetencionRecibida): Promise<DestinoDeDocumentoDeVenta | null> {
    const { repositorio, destinos } = this.dependencias;
    if (retencion.documentoId) return (await repositorio.buscar(retencion.documentoId, false))?.ficha.destino ?? null;
    return (await destinos.activos(operador)).at(0) ?? null;
  }

  private async avisarALaCartera(operador: Operador, retencion: RetencionRecibida, motivo: string): Promise<void> {
    const destino = await this.destinoDe(operador, retencion);
    if (!destino) return;
    await this.dependencias.destinos.avisarRetencionPorAnular(operador, { retencionId: retencion.id, destino, motivo });
  }
}
