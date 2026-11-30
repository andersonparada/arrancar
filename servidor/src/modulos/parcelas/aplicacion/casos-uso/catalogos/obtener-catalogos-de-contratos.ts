import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CatalogosDeContratosDto } from '../../dto/catalogos.dto.js';
import type { ConsultasDeCatalogos } from '../../puertos/consultas-de-catalogos.js';

/** Las localidades, los terceros de la cuenta y las parcelas activas, para registrar o editar un contrato de tenencia. */
export class ObtenerCatalogosDeContratos {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasDeCatalogos }) {}

  ejecutar(operador: Operador): Promise<CatalogosDeContratosDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      localidades: await consultas.localidades(),
      contrapartes: await consultas.contrapartes(),
      parcelas: await consultas.parcelasActivas(),
    }));
  }
}
