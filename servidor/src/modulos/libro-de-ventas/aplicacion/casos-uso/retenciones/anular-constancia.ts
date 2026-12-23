import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ConstanciaAnulada, ConstanciaDeFacturaEspecial } from '../../../dominio/retenciones/errores-de-retenciones.js';
import { periodoQueBloquea } from '../../../dominio/retenciones/periodo-de-aplicacion.js';
import type { RetencionRecibida } from '../../../dominio/retenciones/retencion-recibida.js';
import {
  constanciaConRetenciones,
  type ConstanciaConRetencionesDto,
  type ResultadoConAvisosDto,
} from '../../dto/retenciones.dto.js';
import type { SolicitudDeAnulacionDeConstancia } from '../../dto/solicitud-de-retenciones.js';
import { revisarElPeriodo } from '../documentos/guardia-del-periodo.js';
import { motivoValido } from './ajustar-retencion.js';
import { RECURSO_DE_CONSTANCIAS, type DependenciasDeRetenciones } from './dependencias-de-retenciones.js';

/**
 * Anula una constancia (§7.5): suelta sus retenciones, que vuelven a estar sin constancia (conservan su período). La
 * constancia de una factura especial es el propio documento y no se anula sola. Con el control de períodos encendido, no
 * se anula una que ya cuenta en un mes declarado. Auditoría `anular` con la constancia y sus retenciones como estaban; el
 * archivo se conserva como rastro.
 */
export class AnularConstancia {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /**
   * @throws RecursoNoEncontrado, ConstanciaAnulada, ConstanciaDeFacturaEspecial, MotivoDelAjusteObligatorio, PeriodoDeclarado.
   */
  ejecutar(
    operador: Operador,
    solicitud: SolicitudDeAnulacionDeConstancia,
  ): Promise<ResultadoConAvisosDto<ConstanciaConRetencionesDto>> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.anular(operador, solicitud));
  }

  private async anular(operador: Operador, solicitud: SolicitudDeAnulacionDeConstancia) {
    const { constancias, retenciones, auditoria } = this.dependencias;
    const constancia = await constancias.buscar(solicitud.constanciaId, true);
    if (!constancia) throw new RecursoNoEncontrado('La constancia');
    if (constancia.estado === 'anulada') throw new ConstanciaAnulada();
    if (constancia.esElDocumento) throw new ConstanciaDeFacturaEspecial();
    const motivo = motivoValido(solicitud.motivo);
    const amparadas = await retenciones.deLaConstancia(constancia.id);
    const avisos = await this.avisosDeLosPeriodos(operador, amparadas);
    await auditoria.registrar({
      recurso: RECURSO_DE_CONSTANCIAS,
      registroId: constancia.id,
      accion: 'anular',
      anterior: constanciaConRetenciones(constancia, amparadas),
      motivo,
    });
    await constancias.anular(constancia.id, { anuladoPor: operador.usuarioId, motivo });
    await retenciones.soltarDeLaConstancia(constancia.id);
    const sueltas = amparadas.map((retencion) => ({ ...retencion, constanciaId: null }));
    return {
      resultado: constanciaConRetenciones({ ...constancia, estado: 'anulada' }, sueltas),
      avisos,
    };
  }

  /** Cada mes de las retenciones que se sueltan: declarado y con control, no se toca; sin control, solo avisa. */
  private async avisosDeLosPeriodos(operador: Operador, amparadas: readonly RetencionRecibida[]): Promise<string[]> {
    const { datosDeLaEmpresa, control } = this.dependencias;
    const fechaDeInicio = await datosDeLaEmpresa.fechaDeInicio(operador);
    const periodos = amparadas.map((retencion) => periodoQueBloquea(retencion, fechaDeInicio));
    const avisos = new Set<string>();
    for (const periodo of new Set(periodos.filter((mes) => mes !== null))) {
      for (const aviso of await revisarElPeriodo(control, periodo)) avisos.add(aviso);
    }
    return [...avisos];
  }
}
