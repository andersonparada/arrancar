import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RubroEnUso } from '../../../dominio/errores-de-eliminacion.js';
import { rubroExistente, type DependenciasDeRubros } from './dependencias-de-rubros.js';

export class EliminarRubro {
  constructor(private readonly dependencias: DependenciasDeRubros) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws RubroEnUso si otros registros lo usan: se inactiva en vez de eliminarse.
   */
  ejecutar(operador: Operador, rubroId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const rubro = await rubroExistente(repositorio, rubroId);
      if (await repositorio.enUso(rubro.id)) throw new RubroEnUso();
      const anterior = await consultas.obtener(rubroId);
      await repositorio.eliminar(rubro.id);
      await auditoria.registrar({ recurso: 'cultivos.rubros', registroId: rubroId, accion: 'eliminar', anterior });
    });
  }
}
