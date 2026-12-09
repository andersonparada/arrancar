import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  diagnosticoExistente,
  servicioExistente,
  type DependenciasDeReproduccion,
} from './dependencias-de-reproduccion.js';

export class EliminarServicio {
  constructor(private readonly dependencias: DependenciasDeReproduccion) {}

  /**
   * Elimina un servicio capturado por error; queda en la auditoría con cómo estaba. Si un diagnóstico o un parto
   * se ligó a él, la base lo impide (hay que desligarlo antes).
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws RecursoEnUso si un diagnóstico o un parto depende de él.
   */
  ejecutar(operador: Operador, servicioId: string): Promise<void> {
    const { unidadDeTrabajo, servicios, consultasDeServicios, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const servicio = await servicioExistente(servicios, servicioId);
      const anterior = await consultasDeServicios.obtener(servicioId);
      await servicios.eliminar(servicio);
      const registro = { recurso: 'ganaderia.reproduccion', registroId: servicioId };
      await auditoria.registrar({ ...registro, accion: 'eliminar', anterior });
    });
  }
}

export class EliminarDiagnostico {
  constructor(private readonly dependencias: DependenciasDeReproduccion) {}

  /**
   * Elimina un diagnóstico capturado por error; queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   */
  ejecutar(operador: Operador, diagnosticoId: string): Promise<void> {
    const { unidadDeTrabajo, diagnosticos, consultasDeDiagnosticos, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const diagnostico = await diagnosticoExistente(diagnosticos, diagnosticoId);
      const anterior = await consultasDeDiagnosticos.obtener(diagnosticoId);
      await diagnosticos.eliminar(diagnostico);
      const registro = { recurso: 'ganaderia.reproduccion', registroId: diagnosticoId };
      await auditoria.registrar({ ...registro, accion: 'eliminar', anterior });
    });
  }
}
