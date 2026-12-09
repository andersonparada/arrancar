import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CultivoEnUso } from '../../../dominio/errores-de-eliminacion.js';
import { cultivoExistente, type DependenciasDeCultivos } from './dependencias-de-cultivos.js';

export class EliminarCultivo {
  constructor(private readonly dependencias: DependenciasDeCultivos) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws CultivoEnUso si otros registros lo usan: se inactiva en vez de eliminarse.
   */
  ejecutar(operador: Operador, cultivoId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const cultivo = await cultivoExistente(repositorio, cultivoId);
      if (await repositorio.enUso(cultivo.id)) throw new CultivoEnUso();
      const anterior = await consultas.obtener(cultivoId);
      await repositorio.eliminar(cultivo.id);
      await auditoria.registrar({ recurso: 'cultivos.cultivos', registroId: cultivoId, accion: 'eliminar', anterior });
    });
  }
}
