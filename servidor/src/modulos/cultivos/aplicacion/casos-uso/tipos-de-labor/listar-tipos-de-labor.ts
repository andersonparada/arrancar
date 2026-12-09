import type { SiembraDeCatalogos } from '../../puertos/semillas-de-cultivos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { TipoDeLaborDto } from '../../dto/tipo-de-labor.dto.js';
import type { DependenciasDeTiposDeLabor } from './dependencias-de-tipos-de-labor.js';

/** Los tipos de labor de la empresa, ordenados por nombre. */
export class ListarTiposDeLabor {
  constructor(
    private readonly dependencias: Pick<DependenciasDeTiposDeLabor, 'unidadDeTrabajo' | 'consultas'>,
    private readonly siembra: SiembraDeCatalogos,
  ) {}

  ejecutar(operador: Operador): Promise<TipoDeLaborDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.siembra.ejecutar(operador);
      return consultas.listar();
    });
  }
}
