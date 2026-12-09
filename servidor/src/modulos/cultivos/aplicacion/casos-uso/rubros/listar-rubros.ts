import type { SiembraDeCatalogos } from '../../puertos/semillas-de-cultivos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RubroDto } from '../../dto/rubro.dto.js';
import type { DependenciasDeRubros } from './dependencias-de-rubros.js';

/** Los rubros de la empresa, ordenados por su orden y su nombre. */
export class ListarRubros {
  constructor(
    private readonly dependencias: Pick<DependenciasDeRubros, 'unidadDeTrabajo' | 'consultas'>,
    private readonly siembra: SiembraDeCatalogos,
  ) {}

  ejecutar(operador: Operador): Promise<RubroDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.siembra.ejecutar(operador);
      return consultas.listar();
    });
  }
}
