import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { montoSinNotas as montoEquivalenteSinNotas } from '../../../dominio/retenciones/ajuste-por-nota-de-credito.js';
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
import {
  RECURSO_DE_RETENCIONES,
  retencionBloqueada,
  revisarElPeriodoDeLaRetencion,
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
 * una retención de un mes declarado no se toca. Auditoría `ajustar` con la retención como estaba. Con notas de crédito vigentes,
 * el monto de partida guarda el equivalente sin notas (§5.7).
 */
export class AjustarRetencion {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /** @throws RecursoNoEncontrado, RetencionAnulada, RetencionConConstancia, RetencionAplicada, RetencionInvalida, MotivoDelAjusteObligatorio, PeriodoDeclarado. */
  ejecutar(
    operador: Operador,
    solicitud: SolicitudDeAjusteDeRetencion,
  ): Promise<ResultadoConAvisosDto<RetencionRecibidaDto>> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.ajustar(operador, solicitud));
  }

  private async ajustar(operador: Operador, solicitud: SolicitudDeAjusteDeRetencion) {
    const { retenciones, auditoria } = this.dependencias;
    const factura = await this.facturaBloqueadaPrimero(solicitud.retencionId);
    const retencion = await retencionBloqueada(retenciones, solicitud.retencionId);
    exigirModificable(retencion);
    const motivo = motivoValido(solicitud.motivo);
    const monto = montoDentroDeLaBase(solicitud.monto, retencion);
    const avisos = await revisarElPeriodoDeLaRetencion(this.dependencias, operador, retencion);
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
      montoAntesDeNotas: montoSinNotas(retencion, monto, factura),
      motivoDelAjuste: motivo,
    };
    await retenciones.cambiarMonto(retencion.id, cambio);
    return { resultado: retencionADto({ ...retencion, ...cambio }), avisos };
  }

  /**
   * La factura de la retención con su fila bloqueada **antes** que la retención: es el orden de quien registra o anula
   * una nota de crédito (factura y luego retenciones); al revés habría interbloqueo.
   */
  private async facturaBloqueadaPrimero(retencionId: string) {
    const { retenciones, repositorio } = this.dependencias;
    const sinBloquear = await retenciones.buscar(retencionId, false);
    if (!sinBloquear?.documentoId) return null;
    return repositorio.facturaConNotas(sinBloquear.documentoId, true);
  }
}

/** El monto de partida de las notas de crédito (§5.7): el ajustado ya viene rebajado por las notas vigentes. */
function montoSinNotas(
  retencion: RetencionRecibida,
  monto: number,
  factura: { total: number; totalDeNotasDeCredito: number } | null,
): number {
  if (!factura) return monto;
  return montoEquivalenteSinNotas(monto, retencion.base, {
    total: factura.total,
    notasDeCredito: factura.totalDeNotasDeCredito,
  });
}
