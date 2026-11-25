import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  MotivoDelAjusteObligatorio,
  RetencionAnulada,
  RetencionAplicada,
  RetencionConConstancia,
  RetencionInvalida,
} from '../../../dominio/retenciones/errores-de-retenciones.js';
import type { RetencionRecibida } from '../../../dominio/retenciones/retencion-recibida.js';
import { retencionADto, type ResultadoConAvisosDto, type RetencionRecibidaDto } from '../../dto/retenciones.dto.js';
import type { SolicitudDeAjusteDeRetencion } from '../../dto/solicitud-de-retenciones.js';
import { revisarElPeriodo } from '../documentos/guardia-del-periodo.js';
import {
  RECURSO_DE_RETENCIONES,
  retencionBloqueada,
  type DependenciasDeRetenciones,
} from './dependencias-de-retenciones.js';

const MAXIMO_DEL_MOTIVO = 300;

/**
 * Una retención se toca solo si sigue vigente, sin constancia (su total tendría que cambiar) y sin descontar en un cobro.
 * @throws RetencionAnulada, RetencionConConstancia, RetencionAplicada.
 */
export function exigirModificable(retencion: RetencionRecibida): void {
  if (retencion.estado === 'anulada') throw new RetencionAnulada();
  if (retencion.constanciaId !== null) throw new RetencionConConstancia();
  if (retencion.descontadaEn !== null) throw new RetencionAplicada();
}

/** El motivo, sin espacios sobrantes, de 1 a 300 caracteres. */
export function motivoValido(motivo: string): string {
  const limpio = motivo.trim();
  if (limpio.length < 1 || limpio.length > MAXIMO_DEL_MOTIVO) throw new MotivoDelAjusteObligatorio();
  return limpio;
}

/** El monto en centavos, entre cero y la base de la retención. */
function montoDentroDeLaBase(texto: string, retencion: RetencionRecibida): number {
  const monto = aCentavos(texto);
  if (!Number.isSafeInteger(monto) || monto < 0 || monto > retencion.base) {
    throw new RetencionInvalida('El monto de la retención debe estar entre cero y su base.');
  }
  return monto;
}

/**
 * Cambia el monto de una retención con su motivo (§7.5): entre cero y su base. Con el control de períodos encendido,
 * una retención de un mes declarado no se toca. Auditoría `ajustar` con la retención como estaba. El monto nuevo pasa a
 * ser el de partida si después hay notas de crédito.
 */
export class AjustarRetencion {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /** @throws RecursoNoEncontrado, RetencionAnulada, RetencionConConstancia, RetencionAplicada, RetencionInvalida, MotivoDelAjusteObligatorio, PeriodoDeclarado. */
  ejecutar(
    operador: Operador,
    solicitud: SolicitudDeAjusteDeRetencion,
  ): Promise<ResultadoConAvisosDto<RetencionRecibidaDto>> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.ajustar(solicitud));
  }

  private async ajustar(solicitud: SolicitudDeAjusteDeRetencion) {
    const { retenciones, auditoria, control } = this.dependencias;
    const retencion = await retencionBloqueada(retenciones, solicitud.retencionId);
    exigirModificable(retencion);
    const motivo = motivoValido(solicitud.motivo);
    const monto = montoDentroDeLaBase(solicitud.monto, retencion);
    const avisos = await revisarElPeriodo(control, retencion.periodoDeAplicacion);
    await auditoria.registrar({
      recurso: RECURSO_DE_RETENCIONES,
      registroId: retencion.id,
      accion: 'ajustar',
      anterior: retencionADto(retencion),
      motivo,
    });
    const cambio = {
      monto,
      montoPropuesto: retencion.montoPropuesto,
      montoAntesDeNotas: monto,
      motivoDelAjuste: motivo,
    };
    await retenciones.cambiarMonto(retencion.id, cambio);
    return { resultado: retencionADto({ ...retencion, ...cambio }), avisos };
  }
}
