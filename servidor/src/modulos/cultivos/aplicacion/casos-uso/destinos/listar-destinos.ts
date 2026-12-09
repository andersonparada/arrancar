import type { SiembraDeCatalogos } from '../../puertos/semillas-de-cultivos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DestinoDto } from '../../dto/destino.dto.js';
import type { DependenciasDeDestinos } from './dependencias-de-destinos.js';

/** Los destinos de la empresa, ordenados por nombre. */
export class ListarDestinos {
  constructor(
    private readonly dependencias: Pick<DependenciasDeDestinos, 'unidadDeTrabajo' | 'consultas'>,
    private readonly siembra: SiembraDeCatalogos,
  ) {}

  ejecutar(operador: Operador): Promise<DestinoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.siembra.ejecutar(operador);
      return consultas.listar();
    });
  }
}
