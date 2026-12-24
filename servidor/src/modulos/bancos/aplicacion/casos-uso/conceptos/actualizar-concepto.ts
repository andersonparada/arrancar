import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosDeConcepto } from '../../datos-de-concepto.js';
import type { ConceptoDto, SolicitudDeConcepto } from '../../dto/concepto.dto.js';
import { exigirQuienAprueba, type OpcionesDeConcepto } from './cambio-de-aprobacion.js';
import { conceptoExistente, type DependenciasDeConceptos } from './dependencias-de-conceptos.js';

interface CambioDeConcepto {
  conceptoId: string;
  solicitud: SolicitudDeConcepto;
}

export class ActualizarConcepto {
  constructor(private readonly dependencias: DependenciasDeConceptos) {}

  /**
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws AccesoDenegado si cambia si pide aprobación y no puede aprobar solicitudes.
   */
  ejecutar(
    operador: Operador,
    { conceptoId, solicitud }: CambioDeConcepto,
    opciones: OpcionesDeConcepto = {},
  ): Promise<ConceptoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const concepto = await conceptoExistente(repositorio, conceptoId);
      const anterior = await consultas.obtener(conceptoId);
      const cambiaLaAprobacion =
        solicitud.pideAprobacion !== undefined && solicitud.pideAprobacion !== anterior.pideAprobacion;
      exigirQuienAprueba(cambiaLaAprobacion, operador, opciones);
      concepto.cambiarDatos(datosDeConcepto(solicitud));
      await repositorio.guardar(concepto);
      await this.auditar(anterior, { conceptoId, solicitud, cambiaLaAprobacion });
      return consultas.obtener(conceptoId);
    });
  }

  /** Deja rastro de inactivar o reactivar y, aparte, de cambiar si el concepto pide aprobación (`corregir`). */
  private async auditar(
    anterior: ConceptoDto,
    { conceptoId, solicitud, cambiaLaAprobacion }: CambioDeConcepto & { cambiaLaAprobacion: boolean },
  ): Promise<void> {
    const { auditoria } = this.dependencias;
    const entrada = { recurso: 'bancos.conceptos', registroId: conceptoId, anterior };
    if (cambiaLaAprobacion) await auditoria.registrar({ ...entrada, accion: 'corregir' });
    await auditarCambioDeEstado(auditoria, {
      ...entrada,
      activoAntes: anterior.activo,
      activoDespues: solicitud.activo,
    });
  }
}
