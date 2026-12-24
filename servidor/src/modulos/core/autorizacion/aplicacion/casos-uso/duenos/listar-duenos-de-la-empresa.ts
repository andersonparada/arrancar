import type { ContextoEmpresa } from '../../../../compartido/aplicacion/contexto-empresa.js';
import type { DependenciasDeDuenos } from './dependencias-de-duenos.js';

/** Los dueños vigentes de la empresa activa, solo para verlos. */
export class ListarDuenosDeLaEmpresa {
  constructor(private readonly dependencias: DependenciasDeDuenos) {}

  ejecutar(contexto: ContextoEmpresa) {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(contexto, async () => {
      const duenos = await repositorio.vigentes(contexto.empresaId);
      return duenos.map(({ id, usuario, nombre, designadoEn }) => ({ id, usuario, nombre, designadoEn }));
    });
  }
}
