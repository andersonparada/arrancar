import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RetencionAnulada } from '../../../dominio/retenciones/errores-de-retenciones.js';
import { periodoEscogido } from '../../../dominio/retenciones/periodo-de-aplicacion.js';
import { retencionADto, type ResultadoConAvisosDto, type RetencionRecibidaDto } from '../../dto/retenciones.dto.js';
import type { SolicitudDeCambioDePeriodo } from '../../dto/solicitud-de-retenciones.js';
import { revisarElPeriodo } from '../documentos/guardia-del-periodo.js';
import { motivoValido } from './ajustar-retencion.js';
import {
  RECURSO_DE_RETENCIONES,
  retencionBloqueada,
  revisarElPeriodoDeLaRetencion,
  type DependenciasDeRetenciones,
} from './dependencias-de-retenciones.js';

/**
 * Cambia el período en que se aplica una retención (§7.5). Solo a un mes sin declarar, y solo si el mes de donde sale
 * tampoco lo está (con el control de períodos encendido; apagado, solo avisa). Auditoría `corregir` con la retención y
 * el período como estaban.
 */
export class CambiarPeriodoDeAplicacion {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /** @throws RecursoNoEncontrado, RetencionAnulada, PeriodoDeAplicacionInvalido, MotivoDelAjusteObligatorio, PeriodoDeclarado. */
  ejecutar(
    operador: Operador,
    solicitud: SolicitudDeCambioDePeriodo,
  ): Promise<ResultadoConAvisosDto<RetencionRecibidaDto>> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.cambiar(solicitud));
  }

  private async cambiar(solicitud: SolicitudDeCambioDePeriodo) {
    const { retenciones, auditoria, control } = this.dependencias;
    const retencion = await retencionBloqueada(retenciones, solicitud.retencionId);
    if (retencion.estado === 'anulada') throw new RetencionAnulada();
    const periodo = periodoEscogido(solicitud.periodo);
    const motivo = motivoValido(solicitud.motivo);
    const avisos = [
      ...(await revisarElPeriodoDeLaRetencion(control, retencion)),
      ...(await revisarElPeriodo(control, periodo)),
    ];
    await auditoria.registrar({
      recurso: RECURSO_DE_RETENCIONES,
      registroId: retencion.id,
      accion: 'corregir',
      anterior: retencionADto(retencion),
      motivo,
    });
    await retenciones.cambiarPeriodo(retencion.id, periodo);
    return { resultado: retencionADto({ ...retencion, periodoDeAplicacion: periodo }), avisos: [...new Set(avisos)] };
  }
}
