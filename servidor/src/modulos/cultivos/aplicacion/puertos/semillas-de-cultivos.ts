import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Cultivo } from '../../dominio/cultivo.js';
import type { Destino } from '../../dominio/destino.js';
import type { Rubro } from '../../dominio/rubro.js';
import type { TipoDeLabor } from '../../dominio/tipo-de-labor.js';

/** Catálogos sugeridos que se copian a cada empresa una sola vez. */
export type CatalogoSembrado = 'rubros' | 'destinos' | 'cultivos' | 'ganado';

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
  /**
   * Activa los rubros, tipos de labor y destinos sembrados inactivos que nadie ha editado desde la siembra (lo
   * eliminado no se recrea y lo que la empresa cambió no se toca). El rubro de una labor activada se activa también.
   * Devuelve cada registro activado, con cómo estaba.
   */
  activarDeGanado(nombres: NombresDeGanado): Promise<ActivadoDeGanado[]>;
  /** Deja pendiente de avisar qué destinos se activaron. */
  dejarAviso(destinos: readonly string[]): Promise<void>;
  /** Devuelve los destinos del aviso pendiente y lo da por visto: solo se entrega una vez. */
  tomarAviso(): Promise<string[]>;
}

/** Un registro que la llegada de Ganadería reactivó, para dejar su rastro en la auditoría. */
export interface ActivadoDeGanado {
  recurso: 'cultivos.rubros' | 'cultivos.tipos-de-labor' | 'cultivos.destinos';
  registroId: string;
  nombre: string;
  anterior: unknown;
}

export interface NombresDeGanado {
  rubros: readonly string[];
  tiposDeLabor: readonly string[];
  destinos: readonly string[];
}

/** Lo que un listado necesita para que la empresa tenga sus catálogos sugeridos antes de mostrarlos. */
export interface SiembraDeCatalogos {
  ejecutar(operador: Operador): Promise<void>;
}
