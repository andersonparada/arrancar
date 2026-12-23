import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { laborExistente, RECURSO_DE_LABORES, type DependenciasDeLabores } from './dependencias-de-labores.js';

export class EliminarLabor {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /**
   * Solo si ninguna de sus formas se usó ni tuvo precio (los precios no se borran): entonces solo se inactiva.
   * @throws RecursoNoEncontrado
   * @throws RecursoEnUso
   */
  ejecutar(operador: Operador, laborId: string): Promise<void> {
    const { unidadDeTrabajo, labores, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const labor = await laborExistente(this.dependencias, laborId);
      const anterior = await consultas.obtener(laborId);
      for (const forma of await labores.formasDe(labor.id)) await labores.eliminarForma(forma);
      await labores.eliminar(labor);
      await auditoria.registrar({ recurso: RECURSO_DE_LABORES, registroId: laborId, accion: 'eliminar', anterior });
    });
  }
}
