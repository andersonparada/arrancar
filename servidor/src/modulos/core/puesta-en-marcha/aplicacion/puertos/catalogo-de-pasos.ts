import type { DefinicionPasoDePuestaEnMarcha } from '../../../modulos-sistema/definicion-paso-de-puesta-en-marcha.js';

/** De dónde salen los pasos de la guía «Primeros pasos»: los que aportan los módulos. */
export interface CatalogoDePasos {
  /** Pasos de los módulos **activos** indicados, sin mirar permisos todavía. */
  deLosModulos(modulosActivos: ReadonlySet<string>): readonly DefinicionPasoDePuestaEnMarcha[];
}
