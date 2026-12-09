import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { PotreroParaElegir, RazaParaElegir } from '../../servicios/catalogos.api';

/** Las listas para elegir del formulario del animal, ya como opciones de selector y por nombre. */
export interface CatalogosParaAnimal {
  fincas: OpcionDeRegistro[];
  terceros: OpcionDeRegistro[];
  fierros: OpcionDeRegistro[];
  potreros: PotreroParaElegir[];
  razas: RazaParaElegir[];
}
