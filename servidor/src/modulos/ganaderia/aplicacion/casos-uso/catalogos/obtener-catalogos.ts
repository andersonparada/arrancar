import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CatalogosDeGanaderiaDto } from '../../dto/catalogos.dto.js';
import type { ConsultasDeCatalogosDeGanaderia } from '../../puertos/consultas-de-catalogos.js';

/** Qué listas pide quien llama: cada una exige el permiso de la ventana que la usa. */
export interface ListasPedidas {
  establecimientos: boolean;
  productosSanitarios: boolean;
  /** Quien ve animales: sus fincas y potreros, para filtrar el hato. */
  animales: boolean;
  /** Quien da de alta o corrige animales: además terceros, razas y fierros. */
  altaDeAnimales: boolean;
}

/**
 * Las fincas y los terceros (establecimientos y animales), los artículos (productos sanitarios) y los potreros,
 * razas y fierros (animales); lo no pedido va vacío.
 */
export class ObtenerCatalogosDeGanaderia {
  constructor(
    private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasDeCatalogosDeGanaderia },
  ) {}

  ejecutar(operador: Operador, pedidas: ListasPedidas): Promise<CatalogosDeGanaderiaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    const { establecimientos, productosSanitarios, animales, altaDeAnimales } = pedidas;
    const conTerceros = establecimientos || altaDeAnimales;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      fincas: establecimientos || animales ? await consultas.fincas() : [],
      terceros: conTerceros ? await consultas.terceros() : [],
      articulos: productosSanitarios ? await consultas.articulos() : [],
      parcelas: animales ? await consultas.parcelas() : [],
      razas: altaDeAnimales ? await consultas.razas() : [],
      fierros: altaDeAnimales ? await consultas.fierros() : [],
    }));
  }
}
