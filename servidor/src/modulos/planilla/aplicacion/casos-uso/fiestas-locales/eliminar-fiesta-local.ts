import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { fiestaLocalExistente, type DependenciasDeFiestasLocales } from './dependencias-de-fiestas-locales.js';

export class EliminarFiestaLocal {
  constructor(private readonly dependencias: DependenciasDeFiestasLocales) {}

  /**
   * Queda en la auditoría con cómo estaba. Todavía no hay planillas calculadas que usen la fiesta; cuando existan
   * (PL-5) las que la usaron impiden eliminarla y queda inactivarla.
   * @throws RecursoNoEncontrado si no existe o el operador no ve su localidad.
   */
  ejecutar(operador: Operador, fiestaLocalId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fiestaLocal = await fiestaLocalExistente(repositorio, fiestaLocalId);
      const anterior = await consultas.obtener(fiestaLocalId);
      await repositorio.eliminar(fiestaLocal);
      await auditoria.registrar({
        recurso: 'planilla.fiestas-locales',
        registroId: fiestaLocalId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
