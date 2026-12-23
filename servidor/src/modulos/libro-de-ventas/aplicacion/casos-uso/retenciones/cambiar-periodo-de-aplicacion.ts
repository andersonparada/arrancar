import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDelMes, avisosDeRectificacion } from '../../../dominio/retenciones/avisos-del-mes.js';
import { PeriodoDeAplicacionInvalido, RetencionAnulada } from '../../../dominio/retenciones/errores-de-retenciones.js';
import {
  exigirNoAntesDeLaFactura,
  mesesDe,
  periodoEscogido,
} from '../../../dominio/retenciones/periodo-de-aplicacion.js';
import { cuentaSoloConConstancia, esDeFacturaEspecial } from '../../../dominio/retenciones/reglas-de-retencion.js';
import type { RetencionRecibida } from '../../../dominio/retenciones/retencion-recibida.js';
import { retencionADto, type ResultadoConAvisosDto, type RetencionRecibidaDto } from '../../dto/retenciones.dto.js';
import type { SolicitudDeCambioDePeriodo } from '../../dto/solicitud-de-retenciones.js';
import { motivoValido } from './ajustar-retencion.js';
import {
  RECURSO_DE_RETENCIONES,
  retencionBloqueada,
  revisarElPeriodoDeLaRetencion,
  type DependenciasDeRetenciones,
} from './dependencias-de-retenciones.js';

/**
 * Cambia el período en que se aplica una retención (§7.5, LV-9): nunca antes del mes de la factura ni en las de factura
 * especial. Con el control de períodos encendido no toca un mes declarado, ni el de donde sale ni al que va; apagado,
 * solo avisa. Auditoría `corregir` con la retención y el período como estaban.
 */
export class CambiarPeriodoDeAplicacion {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /** @throws RecursoNoEncontrado, RetencionAnulada, PeriodoDeAplicacionInvalido, MotivoDelAjusteObligatorio, PeriodoDeclarado. */
  ejecutar(
    operador: Operador,
    solicitud: SolicitudDeCambioDePeriodo,
  ): Promise<ResultadoConAvisosDto<RetencionRecibidaDto>> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.cambiar(operador, solicitud));
  }

  private async cambiar(operador: Operador, solicitud: SolicitudDeCambioDePeriodo) {
    const { retenciones, auditoria } = this.dependencias;
    const retencion = await retencionBloqueada(retenciones, solicitud.retencionId);
    const periodo = periodoValido(retencion, solicitud.periodo);
    const motivo = motivoValido(solicitud.motivo);
    const avisos = await this.avisos(operador, retencion, periodo);
    await auditoria.registrar({
      recurso: RECURSO_DE_RETENCIONES,
      registroId: retencion.id,
      accion: 'corregir',
      anterior: retencionADto(retencion),
      motivo,
    });
    await retenciones.cambiarPeriodo(retencion.id, periodo);
    return { resultado: retencionADto({ ...retencion, periodoDeAplicacion: periodo }), avisos };
  }

  private async avisos(operador: Operador, retencion: RetencionRecibida, periodo: string): Promise<string[]> {
    const delOrigen = await revisarElPeriodoDeLaRetencion(this.dependencias, operador, retencion);
    const alDestino = { ...retencion, periodoDeAplicacion: periodo };
    const delDestino = await revisarElPeriodoDeLaRetencion(this.dependencias, operador, alDestino);
    if (!cuentaSoloConConstancia(retencion.regla)) return [...new Set([...delOrigen, ...delDestino])];
    const rectificar = delDestino.length > 0 ? avisosDeRectificacion(periodo) : [];
    return [...new Set([...delOrigen, ...rectificar, ...(await this.avisosDelNuevoMes(retencion, periodo))])];
  }

  private async avisosDelNuevoMes(retencion: RetencionRecibida, periodo: string): Promise<string[]> {
    const { constancias } = this.dependencias;
    const { constanciaId, fechaDelDocumento } = retencion;
    const constancia = constanciaId === null ? null : await constancias.buscar(constanciaId, false);
    const meses = constancia ? mesesDe(fechaDelDocumento, constancia.fecha) : null;
    return avisosDelMes(retencion, meses, periodo);
  }
}

/** El mes escogido, si la retención admite cambiarlo. */
function periodoValido(retencion: RetencionRecibida, fecha: string): string {
  if (retencion.estado === 'anulada') throw new RetencionAnulada();
  if (esDeFacturaEspecial(retencion.regla)) {
    throw new PeriodoDeAplicacionInvalido(
      'La retención de una factura especial es informativa: no tiene mes que cambiar.',
    );
  }
  const periodo = periodoEscogido(fecha);
  exigirNoAntesDeLaFactura(retencion, periodo);
  return periodo;
}
