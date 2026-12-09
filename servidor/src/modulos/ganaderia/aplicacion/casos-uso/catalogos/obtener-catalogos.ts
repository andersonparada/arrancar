import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CatalogosDeGanaderiaDto } from '../../dto/catalogos.dto.js';
import type { ConsultasDeCatalogosDeGanaderia } from '../../puertos/consultas-de-catalogos.js';

/** Qué listas pide quien llama: cada una exige el permiso de la ventana que la usa. */
export interface ListasPedidas {
  establecimientos: boolean;
  productosSanitarios: boolean;
}

/** Las fincas y los terceros (establecimientos) y los artículos (productos sanitarios); lo no pedido va vacío. */
export class ObtenerCatalogosDeGanaderia {
  constructor(
    private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasDeCatalogosDeGanaderia },
  ) {}

  ejecutar(operador: Operador, pedidas: ListasPedidas): Promise<CatalogosDeGanaderiaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      fincas: pedidas.establecimientos ? await consultas.fincas() : [],
      terceros: pedidas.establecimientos ? await consultas.terceros() : [],
      articulos: pedidas.productosSanitarios ? await consultas.articulos() : [],
    }));
  }
}
