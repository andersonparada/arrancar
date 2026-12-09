import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Cultivo } from '../../dominio/cultivo.js';
import type { Destino } from '../../dominio/destino.js';
import type { Rubro } from '../../dominio/rubro.js';
import type { TipoDeLabor } from '../../dominio/tipo-de-labor.js';

/** Catálogos sugeridos que se copian a cada empresa una sola vez. */
export type CatalogoSembrado = 'rubros' | 'destinos' | 'cultivos';

/** Lo que hace falta para dar a la empresa sus catálogos iniciales. La seguridad por empresa (RLS) limita lo que se ve. */
export interface SemillasDeCultivos {
  /**
   * Reclama la siembra de un catálogo para la empresa: devuelve `true` solo la primera vez (y deja la marca), aunque
   * después la empresa elimine todo el catálogo; si dos siembras se cruzan, solo una la recibe.
   */
  reclamar(catalogo: CatalogoSembrado): Promise<boolean>;
  /** Agrega los rubros y sus tipos de labor; si dos siembras se cruzan, el segundo intento no repite nombres. */
  sembrarRubros(rubros: readonly Rubro[], tipos: readonly TipoDeLabor[]): Promise<void>;
  sembrarDestinos(destinos: readonly Destino[]): Promise<void>;
  sembrarCultivos(cultivos: readonly Cultivo[]): Promise<void>;
}

/** Lo que un listado necesita para que la empresa tenga sus catálogos sugeridos antes de mostrarlos. */
export interface SiembraDeCatalogos {
  ejecutar(operador: Operador): Promise<void>;
}
