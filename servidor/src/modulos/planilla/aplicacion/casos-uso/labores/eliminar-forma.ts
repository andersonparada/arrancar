import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  formaExistente,
  laborExistente,
  RECURSO_DE_LABORES,
  type DependenciasDeLabores,
} from './dependencias-de-labores.js';

export class EliminarForma {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /**
   * Solo si nadie la usó ni tuvo precio; si no, se inactiva.
   * @throws RecursoNoEncontrado
   * @throws RecursoEnUso
   */
  ejecutar(operador: Operador, { laborId, formaId }: { laborId: string; formaId: string }): Promise<void> {
    const { unidadDeTrabajo, labores, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await laborExistente(this.dependencias, laborId);
      const forma = await formaExistente(this.dependencias, { laborId, formaId });
      const anterior = await consultas.obtener(laborId);
      await labores.eliminarForma(forma);
      await auditoria.registrar({ recurso: RECURSO_DE_LABORES, registroId: formaId, accion: 'eliminar', anterior });
    });
  }
}
