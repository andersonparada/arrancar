import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { establecimientoExistente, type DependenciasDeEstablecimientos } from './dependencias-de-establecimientos.js';

export class EliminarEstablecimiento {
  constructor(private readonly dependencias: DependenciasDeEstablecimientos) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws RecursoEnUso si otros datos lo usan (la base de datos lo impide).
   */
  ejecutar(operador: Operador, establecimientoId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const establecimiento = await establecimientoExistente(repositorio, establecimientoId);
      const anterior = await consultas.obtener(establecimientoId);
      await repositorio.eliminar(establecimiento);
      await auditoria.registrar({
        recurso: 'ganaderia.establecimientos',
        registroId: establecimientoId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
