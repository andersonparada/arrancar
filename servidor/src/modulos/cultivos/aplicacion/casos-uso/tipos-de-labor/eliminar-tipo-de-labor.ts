import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { TipoDeLaborEnUso } from '../../../dominio/errores-de-eliminacion.js';
import { tipoDeLaborExistente, type DependenciasDeTiposDeLabor } from './dependencias-de-tipos-de-labor.js';

export class EliminarTipoDeLabor {
  constructor(private readonly dependencias: DependenciasDeTiposDeLabor) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws TipoDeLaborEnUso si otros registros lo usan: se inactiva en vez de eliminarse.
   */
  ejecutar(operador: Operador, tipoDeLaborId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const tipoDeLabor = await tipoDeLaborExistente(repositorio, tipoDeLaborId);
      if (await repositorio.enUso(tipoDeLabor.id)) throw new TipoDeLaborEnUso();
      const anterior = await consultas.obtener(tipoDeLaborId);
      await repositorio.eliminar(tipoDeLabor.id);
      await auditoria.registrar({
        recurso: 'cultivos.tipos-de-labor',
        registroId: tipoDeLaborId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
