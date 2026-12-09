import type { SiembraDeCatalogos } from '../../puertos/semillas-de-cultivos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CultivoDto } from '../../dto/cultivo.dto.js';
import type { DependenciasDeCultivos } from './dependencias-de-cultivos.js';

/** Los cultivos de la empresa, ordenados por nombre. */
export class ListarCultivos {
  constructor(
    private readonly dependencias: Pick<DependenciasDeCultivos, 'unidadDeTrabajo' | 'consultas'>,
    private readonly siembra: SiembraDeCatalogos,
  ) {}

  ejecutar(operador: Operador): Promise<CultivoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.siembra.ejecutar(operador);
      return consultas.listar();
    });
  }
}
